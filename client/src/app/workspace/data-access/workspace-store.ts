import { computed, Injectable, signal } from '@angular/core';
import type {
  JourneyPointDraft,
  LocationCode,
  LocationCodeRefusal,
  ReviewProblem,
  StopSkipPass,
} from '../domain';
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
import { countDiagnostics, summarizeImport, type JourneyImport } from './journey-import';
import { indexJourney, projectJourney, type IndexedJourneyPoint } from './journey-projection';
import { lintTexts, type ReviewFile } from './review';
import { readSferaFile, writeSferaFile, type JourneyFile } from './sfera-file';

/** Edits within this time of each other cause one lint run, after the last edit (#112). */
const LINT_DEBOUNCE_MS = 150;
/** SPIKE: the debounces the status line offers, to compare how they feel. */
export const LINT_DEBOUNCE_CHOICES: readonly number[] = [LINT_DEBOUNCE_MS, 5000];

/** What lint reported for one revision of the Journey. */
export interface JourneyLint {
  readonly problems: ReadonlyMap<string, readonly ReviewProblem[]>;
  readonly errors: number;
  readonly warnings: number;
  /** Serialization, encoding and lint, on the main thread. */
  readonly lintMs: number;
  /** From the last edit to this result, the debounce included. */
  readonly afterEditMs?: number;
}

/** The one owner of the uploaded documents of the Journey. */
@Injectable()
export class WorkspaceStore {
  private readonly documents = signal<readonly JourneyFile[]>([]);
  /** What the last upload made of each file. Edits do not change it. */
  private readonly lastImport = signal<JourneyImport>({
    files: [],
    documents: [],
    documentIndexes: [],
  });
  /**
   * The text of each document right after the upload, in the order of `documents`. Review compares
   * against this and not against the uploaded text, so the start tags that the DOM joins into one
   * line do not show up as the user's edits.
   */
  private readonly baselines = signal<readonly string[]>([]);
  /** The text of each document as exported. Nothing reads it, and nothing serializes, outside Review. */
  private readonly currentTexts = computed(() =>
    timed('write files (currentTexts)', () => this.documents().map(writeSferaFile)),
  );
  private uploadCount = 0;
  /** Counts the changes of the Journey, so a lint result for an older one is dropped. */
  private revision = 0;
  private lintTimer: ReturnType<typeof setTimeout> | undefined;
  private lastEditAt = 0;
  private readonly lintResult = signal<JourneyLint | undefined>(undefined);
  private readonly lintPending = signal(false);

  /** What lint reported for the latest revision that it finished. */
  readonly latestLint = this.lintResult.asReadonly();
  /** True from an edit until lint has reported on it. */
  readonly linting = this.lintPending.asReadonly();
  /** SPIKE: how long lint waits after the last edit. The next edit uses a new value. */
  readonly lintDebounceMs = signal(LINT_DEBOUNCE_MS);

  /** The JourneyPoints of the Journey, in journey order. */
  readonly journeyPoints = computed(() =>
    timed('project (journeyPoints)', () => projectJourney(sortJourneyFiles(this.documents()))),
  );
  /**
   * Every Source file of the last upload in upload order, with what import made of it and, once
   * lint has run on the Baselines, the counts of what lint reports.
   */
  readonly sourceFiles = computed(() => this.lastImport().files);
  /** The operational train number of the JourneyProfile. */
  readonly trainNumber = computed(() => this.lastImport().trainNumber);
  readonly journeyLoaded = computed(() => this.documents().length > 0);
  /** Every uploaded file in upload order, with whether it differs from the upload. */
  readonly reviewFiles = computed<readonly ReviewFile[]>(() => {
    const texts = this.currentTexts();
    const baselines = this.baselines();
    return this.documents().map(({ fileName, root }, index) => ({
      key: String(index),
      fileName,
      root,
      changed: texts[index] !== baselines[index],
    }));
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
      this.documents.set(copies);
      this.scheduleLint();
    }
    return result;
  }

  /**
   * Replaces the whole Journey with the given files, then lints the Baselines and adds the counts
   * to the Source files. When lint itself fails, the Source files go without counts.
   */
  async upload(files: readonly File[]): Promise<void> {
    const upload = ++this.uploadCount;
    const texts = await Promise.all(files.map((file) => file.text()));
    if (upload !== this.uploadCount) {
      return;
    }
    const journeyImport = summarizeImport(
      files.map((file, index) => ({
        size: file.size,
        result: readSferaFile(file.name, texts[index]),
      })),
    );
    const baselines = journeyImport.documents.map(writeSferaFile);
    this.documents.set(journeyImport.documents);
    this.baselines.set(baselines);
    this.lastImport.set(journeyImport);
    // After import, lint runs at once and its result is also the first result of the Journey.
    clearTimeout(this.lintTimer);
    const revision = ++this.revision;
    this.lintPending.set(true);
    const start = performance.now();
    let problems: ReadonlyMap<string, readonly ReviewProblem[]>;
    try {
      problems = await lintTexts(baselines.map((text, index) => ({ key: String(index), text })));
    } catch {
      this.lintPending.set(false);
      return;
    }
    if (upload === this.uploadCount) {
      this.lastImport.set({ ...journeyImport, files: countDiagnostics(journeyImport, problems) });
    }
    if (revision === this.revision) {
      this.lintResult.set(toJourneyLint(problems, performance.now() - start));
      this.lintPending.set(false);
    }
  }

  /** The text of the file before the edits and as exported now. Nothing if no file has the key. */
  reviewTexts(key: string): { readonly before: string; readonly after: string } | undefined {
    const index = Number(key);
    const before = this.baselines()[index];
    return before === undefined ? undefined : { before, after: this.currentTexts()[index] };
  }

  /**
   * Lints every file as it would be exported, and returns the problems by file key. Every file
   * has an entry. It rejects when lint itself fails, which is not a problem of a file.
   */
  lintJourney(): Promise<ReadonlyMap<string, readonly ReviewProblem[]>> {
    return lintTexts(this.currentTexts().map((text, index) => ({ key: String(index), text })));
  }

  /** Lints the Journey once no edit has come for `lintDebounceMs`. Each edit restarts the wait. */
  private scheduleLint(): void {
    const revision = ++this.revision;
    this.lastEditAt = performance.now();
    this.lintPending.set(true);
    clearTimeout(this.lintTimer);
    this.lintTimer = setTimeout(() => void this.lintRevision(revision), this.lintDebounceMs());
  }

  private async lintRevision(revision: number): Promise<void> {
    const start = performance.now();
    let problems: ReadonlyMap<string, readonly ReviewProblem[]>;
    try {
      problems = await this.lintJourney();
    } catch {
      if (revision === this.revision) {
        this.lintPending.set(false);
      }
      return;
    }
    // An edit after this revision has its own lint run coming, so this result is already old.
    if (revision !== this.revision) {
      return;
    }
    const end = performance.now();
    this.lintResult.set(toJourneyLint(problems, end - start, end - this.lastEditAt));
    this.lintPending.set(false);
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
    const t0 = performance.now();
    const copies = this.copyDocuments();
    const t1 = performance.now();
    const files = sortJourneyFiles(copies);
    const entries = indexJourney(files);
    const t2 = performance.now();
    const entry = entries.find((candidate) => candidate.point.key === key);
    if (!entry) {
      return undefined;
    }
    const refusal = change(entry, files, entries);
    const t3 = performance.now();
    if (refusal === undefined) {
      this.documents.set(copies);
      this.scheduleLint();
    }
    spikeTiming('clone', t1 - t0);
    spikeTiming('sort + index', t2 - t1);
    spikeTiming('change', t3 - t2);
    return refusal;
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

  /** Zips every uploaded file under its uploaded name. Has no side effect. */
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

/** SPIKE: timings per step, read from the console as `spikeTimings`. */
function spikeTiming(step: string, ms: number): void {
  const store = globalThis as { spikeTimings?: { step: string; ms: number; at: number }[] };
  (store.spikeTimings ??= []).push({ step, ms, at: performance.now() });
}

function timed<T>(step: string, run: () => T): T {
  const start = performance.now();
  const result = run();
  spikeTiming(step, performance.now() - start);
  return result;
}

function toJourneyLint(
  problems: ReadonlyMap<string, readonly ReviewProblem[]>,
  lintMs: number,
  afterEditMs?: number,
): JourneyLint {
  const all = [...problems.values()].flat();
  const errors = all.filter((problem) => problem.severity === 'error').length;
  return { problems, errors, warnings: all.length - errors, lintMs, afterEditMs };
}

function secureRandom(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}
