import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { importSourceFile } from 'sfex-lint';
import type { JourneyPointDraft, LocationCode, LocationCodeRefusal, StopSkipPass } from '../domain';
import {
  addJourneyPoint,
  placeAtGap,
  suggestPrimaryLocationCode,
  type AddResult,
} from './journey-add';
import { deleteJourneyPoint, previewDelete, type DeletePreview } from './journey-delete';
import { zipJourney, type JourneyArchive } from './journey-archive';
import {
  moveJourneyPoint,
  setAbbreviation,
  setLocation,
  setLocationCode,
  setName,
  setSignalFunctions,
  setSignalName,
  setStopSkipPass,
  type ServicePointEntry,
  type SignalEntry,
} from './journey-edits';
import { sortJourneyFiles, type JourneyFiles } from './journey-files';
import {
  addToJourney,
  EMPTY_IMPORT_LOG,
  importRows,
  trainNumber,
  type ImportLog,
  type ReadSourceFile,
} from './journey-import';
import { indexJourney, projectJourney, type IndexedJourneyPoint } from './journey-projection';
import { readPrototypeSegmentBoundaries } from './prototype-segment-boundaries';
import { lintTexts, type JourneyLint, type ProblemsByKey, type ReviewFile } from './review';
import { writeSferaFile, type JourneyFile } from './sfera-file';

/**
 * How long lint waits after an edit. Each edit within this time starts the wait again, so a user
 * who types causes one lint run. #112 measured it.
 */
const LINT_DELAY_MS = 150;

/** The one owner of the Journey files of the Journey. */
@Injectable()
export class WorkspaceStore {
  /** The Journey files in the Journey's order. Each file name is unique. */
  private readonly documents = signal<readonly JourneyFile[]>([]);
  /** What every upload since the last clear made of its Source files. Edits do not change it. */
  private readonly importLog = signal<ImportLog>(EMPTY_IMPORT_LOG);
  /**
   * The Baseline of each Journey file by file name: its text right after it entered the Journey.
   * Review compares against this and not against the uploaded text, so the start tags that the
   * DOM joins into one line do not show up as the user's edits.
   */
  private readonly baselines = signal<ReadonlyMap<string, string>>(new Map());
  /** The text of each Journey file as exported, by file name. Lint and Review read it. */
  private readonly currentTexts = computed(
    () =>
      new Map(this.documents().map((document) => [document.fileName, writeSferaFile(document)])),
  );
  private uploadCount = 0;
  /** Counts the changes of the documents. Lint keeps a result only for the latest revision. */
  private readonly revision = signal(0);
  /** The revision that the latest finished lint run checked, and its problems unless it failed. */
  private readonly lintRun = signal<{
    readonly revision: number;
    readonly problems?: ProblemsByKey;
  }>({ revision: 0, problems: new Map() });
  private lintTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.lintTimer));
  }

  /** The JourneyPoints of the Journey, in journey order. */
  readonly journeyPoints = computed(() => projectJourney(sortJourneyFiles(this.documents())));
  /** PROTOTYPE for #66: every SegmentProfileReference in JourneyProfile order. */
  readonly prototypeSegmentBoundaries = computed(() =>
    readPrototypeSegmentBoundaries(sortJourneyFiles(this.documents())),
  );
  /**
   * The rows of the Import summary: every Journey file of the Journey with its Source file and
   * what lint reports on it now, then every file that an upload since the last clear kept out.
   */
  readonly importRows = computed(() =>
    importRows(this.documents(), this.importLog(), this.lint().problems),
  );
  /** The operational train number of the JourneyProfile. */
  readonly trainNumber = computed(() => trainNumber(this.documents()));
  readonly journeyLoaded = computed(() => this.documents().length > 0);
  readonly journeyFileCount = computed(() => this.documents().length);
  /**
   * Every Journey file in the Journey's order, auxiliary files included, with whether it differs
   * from its Baseline.
   */
  readonly reviewFiles = computed<readonly ReviewFile[]>(() => {
    const texts = this.currentTexts();
    const baselines = this.baselines();
    return this.documents().map(({ fileName, root }) => ({
      key: fileName,
      fileName,
      root,
      changed: texts.get(fileName) !== baselines.get(fileName),
    }));
  });
  /** What lint reports on the Journey as it is now. */
  readonly lint = computed<JourneyLint>(() => {
    const { revision, problems } = this.lintRun();
    if (revision !== this.revision()) {
      return { status: 'checking', problems };
    }
    return problems ? { status: 'done', problems } : { status: 'failed' };
  });
  /** The primary location code that the form of a new Service Point starts with. */
  readonly suggestedPrimaryLocationCode = computed(() =>
    suggestPrimaryLocationCode(sortJourneyFiles(this.documents())),
  );

  /** Where a JourneyPoint added at the gap above JourneyPoint `gap` lands. */
  previewAdd(
    gap: number,
  ): { readonly segmentProfileId: string; readonly location: number } | undefined {
    const files = sortJourneyFiles(this.documents());
    const place = placeAtGap(files, indexJourney(files), gap);
    return (
      place && {
        segmentProfileId: place.segment.segmentProfile.getAttribute('SP_ID') ?? '',
        location: place.location,
      }
    );
  }

  /** Adds the draft at the gap above JourneyPoint `gap`. A refused add changes nothing. */
  addJourneyPoint(draft: JourneyPointDraft, gap: number): AddResult {
    const copies = this.copyDocuments();
    const files = sortJourneyFiles(copies);
    const result = addJourneyPoint(draft, files, indexJourney(files), gap, secureRandom);
    if (result.ok) {
      this.commitEdit(copies);
    }
    return result;
  }

  /**
   * Adds the Journey files of the given Source files to the Journey, then lints the Journey at
   * once. Lint decides what each Source file yields.
   */
  async upload(files: readonly File[]): Promise<void> {
    const upload = ++this.uploadCount;
    const read = await Promise.all(files.map(readSourceFile));
    if (upload !== this.uploadCount) {
      return;
    }
    const { journey, log } = addToJourney(
      { documents: this.documents(), baselines: this.baselines() },
      this.importLog(),
      this.currentTexts(),
      read,
    );
    this.baselines.set(journey.baselines);
    this.importLog.set(log);
    this.setDocuments(journey.documents);
    clearTimeout(this.lintTimer);
    await this.lintNow();
  }

  /** Removes every Journey file, Baseline and edit, and the Import summary. */
  clear(): void {
    this.uploadCount += 1;
    clearTimeout(this.lintTimer);
    this.baselines.set(new Map());
    this.importLog.set(EMPTY_IMPORT_LOG);
    this.setDocuments([]);
    this.lintRun.set({ revision: this.revision(), problems: new Map() });
  }

  /** The text of the file before the edits and as exported now. Nothing if no file has the key. */
  reviewTexts(key: string): { readonly before: string; readonly after: string } | undefined {
    const before = this.baselines().get(key);
    const after = this.currentTexts().get(key);
    return before === undefined || after === undefined ? undefined : { before, after };
  }

  /**
   * Lints every Journey file as it would be exported, and returns the problems by file name.
   * Every file has an entry. It rejects when lint itself fails, which is not a problem of a file.
   */
  lintJourney(): Promise<ProblemsByKey> {
    return lintTexts([...this.currentTexts()].map(([key, text]) => ({ key, text })));
  }

  /** Sets the name of the Service Point's TAF_TAP_Location. A blank name removes it. */
  setServicePointName(key: string, name: string): void {
    this.editServicePoint(key, (entry) => setName(entry, name));
  }

  /** Sets the abbreviation of the Service Point's TAF_TAP_Location. A blank one removes it. */
  setServicePointAbbreviation(key: string, abbreviation: string): void {
    this.editServicePoint(key, (entry) => setAbbreviation(entry, abbreviation));
  }

  /** Sets stop, skip or pass on the JourneyProfile constraint of this Service Point. */
  setStopSkipPass(key: string, value: StopSkipPass): void {
    this.editServicePoint(key, (entry) => setStopSkipPass(entry, value));
  }

  /**
   * Changes the location code of the Service Point's TAF_TAP_Location and of every TimingPoint
   * that refers to it. Returns why it refused, and then changes nothing.
   */
  setLocationCode(key: string, code: LocationCode): LocationCodeRefusal | undefined {
    return this.editServicePoint(key, (entry, files) => setLocationCode(entry, files, code));
  }

  /** Sets the location of a JourneyPoint, in metres within its SegmentProfile. */
  setLocation(key: string, location: number): void {
    this.edit(key, (entry) => setLocation(entry, location));
  }

  /**
   * Moves a JourneyPoint to a new position in the Journey view, counted as in the list after the
   * move. It gets the midpoint location of its new neighbours.
   */
  moveJourneyPoint(key: string, toIndex: number): void {
    this.edit(key, (entry, _files, entries) => moveJourneyPoint(entry, entries, toIndex));
  }

  /** Sets the Signal name. A blank one removes it. */
  setSignalName(key: string, signalName: string): void {
    this.editSignal(key, (entry) => setSignalName(entry, signalName));
  }

  setSignalFunctions(key: string, functions: readonly string[]): void {
    this.editSignal(key, (entry) => setSignalFunctions(entry, functions));
  }

  /**
   * What deleting the JourneyPoint would keep, for the confirmation. Undefined when no JourneyPoint
   * has the key. Changes nothing.
   */
  previewDelete(key: string): DeletePreview | undefined {
    const files = sortJourneyFiles(this.documents());
    const entry = indexJourney(files).find((candidate) => candidate.point.key === key);
    return entry && previewDelete(entry, files);
  }

  /**
   * Deletes a Service Point or Signal from every file it is in. A TAF_TAP_Location that another
   * TimingPoint still refers to stays. An unknown key changes nothing.
   */
  deleteJourneyPoint(key: string): void {
    this.edit(key, (entry, files) => deleteJourneyPoint(entry, files));
  }

  /**
   * Runs an edit on copies of the documents and stores the copies, unless the edit returns a
   * refusal. Earlier sets of documents never change. Does nothing when no JourneyPoint has the key.
   */
  private edit<R>(
    key: string,
    change: (
      entry: IndexedJourneyPoint,
      files: JourneyFiles,
      entries: readonly IndexedJourneyPoint[],
    ) => R | undefined,
  ): R | undefined {
    const copies = this.copyDocuments();
    const files = sortJourneyFiles(copies);
    const entries = indexJourney(files);
    const entry = entries.find((candidate) => candidate.point.key === key);
    if (!entry) {
      return undefined;
    }
    const refusal = change(entry, files, entries);
    if (refusal === undefined) {
      this.commitEdit(copies);
    }
    return refusal;
  }

  /** Stores the edited documents, and lints them once no other edit follows within the delay. */
  private commitEdit(documents: readonly JourneyFile[]): void {
    this.setDocuments(documents);
    clearTimeout(this.lintTimer);
    this.lintTimer = setTimeout(() => void this.lintNow(), LINT_DELAY_MS);
  }

  private setDocuments(documents: readonly JourneyFile[]): void {
    this.documents.set(documents);
    this.revision.update((revision) => revision + 1);
  }

  /**
   * Lints the Journey as it is now and keeps the result, unless the Journey changed meanwhile.
   * Returns the problems, or nothing when lint itself failed.
   */
  private async lintNow(): Promise<ProblemsByKey | undefined> {
    const revision = this.revision();
    const problems = await this.lintJourney().catch(() => undefined);
    if (revision === this.revision()) {
      this.lintRun.set({ revision, problems });
    }
    return problems;
  }

  private copyDocuments(): JourneyFile[] {
    return this.documents().map((document) => ({
      ...document,
      xml: document.xml.cloneNode(true) as Document,
    }));
  }

  private editServicePoint<R>(
    key: string,
    change: (entry: ServicePointEntry, files: JourneyFiles) => R | undefined,
  ): R | undefined {
    return this.edit(key, (entry, files) => ('nodes' in entry ? change(entry, files) : undefined));
  }

  private editSignal(key: string, change: (entry: SignalEntry) => void): void {
    this.edit(key, (entry) => ('signal' in entry ? change(entry) : undefined));
  }

  /** Zips every Journey file under its name, auxiliary files unchanged. Has no side effect. */
  exportArchive(): JourneyArchive {
    const documents = this.documents();
    const journeyProfile = sortJourneyFiles(documents).journeyProfile;
    const fileName = journeyProfile
      ? `${journeyProfile.fileName.replace(/\.[^.]*$/, '')}.zip`
      : 'journey.zip';
    return zipJourney(
      fileName,
      documents.map((document) => ({
        fileName: document.fileName,
        text: writeSferaFile(document),
      })),
    );
  }
}

/** Asks lint what the Source file yields. */
async function readSourceFile(file: File): Promise<ReadSourceFile> {
  const content = new Uint8Array(await file.arrayBuffer());
  return {
    fileName: file.name,
    size: file.size,
    result: await importSourceFile({ fileName: file.name, content }),
  };
}

function secureRandom(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}
