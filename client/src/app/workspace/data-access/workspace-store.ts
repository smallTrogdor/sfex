import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { importSourceFile } from 'sfex-lint';
import {
  generateTrainCharacteristicsId,
  NEW_PROFILE_VERSION,
  sameTrainCharacteristics,
  canHaveStopType,
  completeTimingPointId,
  sortUploadPreview,
  type JourneyPointDraft,
  type LocationCode,
  type LocationCodeRefusal,
  type MoveRefusal,
  type NewJourneyFiles,
  type StopSkipPass,
  type StopType,
  type TimeField,
  type TimingPointIdRefusal,
  type TrainCharacteristics,
  type TrainCharacteristicsField,
  type TrainCharacteristicsRange,
} from '../domain';
import {
  addedLocation,
  addJourneyPoint,
  placeAtGap,
  suggestPrimaryLocationCode,
  type AddResult,
} from './journey-add';
import {
  createJourneyFiles,
  journeyInventory,
  suggestCompanyIds,
  type CreateResult,
} from './journey-create';
import { deleteJourneyPoint, previewDelete, type DeletePreview } from './journey-delete';
import { zipJourney, type JourneyArchive } from './journey-archive';
import {
  setAbbreviation,
  setKilometreReferences,
  setLocation,
  setLocationCode,
  setName,
  setSignalFunctions,
  setSignalName,
  setStopSkipPass,
  setTimingPointId,
  type ServicePointEntry,
  type SignalEntry,
} from './journey-edits';
import { keepEndOfJourney, servicePointOrder } from './journey-end';
import { sortJourneyFiles, type JourneyFiles } from './journey-files';
import { addStopType, removeStopType, setStopType } from './journey-stop-type';
import { setTime } from './journey-times';
import { moveJourneyPoint } from './journey-move';
import {
  addToJourney,
  journeyFileRows,
  missingSegmentProfiles,
  type ImportLog,
  type ReadSourceFile,
} from './journey-import';
import {
  indexJourney,
  projectJourney,
  readSegmentBoundaries,
  servicePointKey,
  type IndexedJourneyPoint,
} from './journey-projection';
import {
  addTrainCharacteristicsFile,
  addTrainCharacteristicsRef,
  readTrainCharacteristics,
  readTrainCharacteristicsRanges,
  setTrainCharacteristicsValue,
} from './journey-train-characteristics';
import { lintTexts, type JourneyLint, type LintResult, type ReviewFile } from './review';
import { writeSferaFile, type JourneyFile } from './sfera-file';

/**
 * How long lint waits after an edit. Each edit within this time starts the wait again, so a user
 * who types causes one lint run. #112 measured it.
 */
const LINT_DELAY_MS = 150;

/** The outcome of a TP_ID edit. The key of the Row changes with the TP_ID. */
export type TimingPointIdResult =
  | { readonly ok: true; readonly key: string }
  | { readonly ok: false; readonly refusal: TimingPointIdRefusal };

/** The lint result of an empty Journey. Lint does not run on it. */
const NO_PROBLEMS: LintResult = { byFile: new Map(), journeyWide: [] };

/** The one owner of the Journey files of the Journey. */
@Injectable()
export class WorkspaceStore {
  /** The Journey files in the Journey's order. Each file name is unique. */
  private readonly documents = signal<readonly JourneyFile[]>([]);
  /** What import recorded about each uploaded Journey file of the Journey. Edits do not change it. */
  private readonly importLog = signal<ImportLog>(new Map());
  /** The Source files of the staged upload as lint read them. Undefined while no upload is staged. */
  private readonly stagedUpload = signal<readonly ReadSourceFile[] | undefined>(undefined);
  /**
   * What the staged upload makes of the Journey as it is now. The Upload preview shows it, and
   * confirming commits it, so the two cannot disagree.
   */
  private readonly stagedResult = computed(() => {
    const staged = this.stagedUpload();
    return (
      staged &&
      addToJourney(
        { documents: this.documents(), baselines: this.baselines() },
        this.importLog(),
        this.currentTexts(),
        staged,
      )
    );
  });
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
  /**
   * The SegmentProfileReference that a TrainCharacteristics of the next confirmed upload applies
   * from. Undefined unless the user uploads from an uncovered range.
   */
  private trainCharacteristicsUploadStart: number | undefined;
  /** Counts the changes of the documents. Lint keeps a result only for the latest revision. */
  private readonly revision = signal(0);
  /** The revision that the latest finished lint run checked, and its result unless it failed. */
  private readonly lintRun = signal<{
    readonly revision: number;
    readonly result?: LintResult;
  }>({ revision: 0, result: NO_PROBLEMS });
  private lintTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.lintTimer));
  }

  /** The JourneyPoints of the Journey, in journey order. */
  readonly journeyPoints = computed(() => projectJourney(sortJourneyFiles(this.documents())));
  /** The Segment boundary of every SegmentProfileReference, in JourneyProfile order. */
  readonly segmentBoundaries = computed(() =>
    readSegmentBoundaries(sortJourneyFiles(this.documents())),
  );
  /**
   * The rows of the File explorer: every Journey file of the Journey in the Journey's order, with
   * its Source file and what lint reports on it now.
   */
  readonly journeyFiles = computed(() =>
    journeyFileRows(this.documents(), this.importLog(), this.lint().problems),
  );
  /** The SegmentProfileReferences of the JourneyProfile that no Journey file matches. */
  readonly missingSegmentProfiles = computed(() => missingSegmentProfiles(this.documents()));
  /**
   * The Upload preview: what each file of the staged upload would do to the Journey, the rows
   * that need attention first. Undefined while no upload is staged.
   */
  readonly uploadPreview = computed(() => {
    const result = this.stagedResult();
    return result && sortUploadPreview(result.preview);
  });
  /** Whether the Journey has a JourneyProfile and a TrainCharacteristics, and its SegmentProfiles. */
  readonly journeyInventory = computed(() => journeyInventory(this.documents()));
  /** The `IM_ID` and the `TC_RU_ID` that the Add Journey files form starts with. */
  readonly suggestedCompanyIds = computed(() => suggestCompanyIds(this.documents()));
  readonly journeyLoaded = computed(() => this.documents().length > 0);
  /** The TrainCharacteristics of the Journey, by file name. */
  readonly trainCharacteristics = computed(() => readTrainCharacteristics(this.documents()));
  /** The ranges of the Train Characteristics view, in JourneyProfile order. */
  readonly trainCharacteristicsRanges = computed(() =>
    readTrainCharacteristicsRanges(this.documents()),
  );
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
    const { revision, result } = this.lintRun();
    const found = { problems: result?.byFile, journeyProblems: result?.journeyWide ?? [] };
    if (revision !== this.revision()) {
      return { status: 'checking', ...found };
    }
    return result ? { status: 'done', ...found } : { status: 'failed', journeyProblems: [] };
  });
  /** The primary location code that the form of a new Service Point starts with. */
  readonly suggestedPrimaryLocationCode = computed(() =>
    suggestPrimaryLocationCode(sortJourneyFiles(this.documents())),
  );

  /**
   * The SegmentProfile and the location a JourneyPoint added at the gap above JourneyPoint `gap`
   * gets after the Redistribution. Changes nothing.
   */
  previewAdd(
    gap: number,
  ): { readonly segmentProfileId: string; readonly location: number } | undefined {
    const files = sortJourneyFiles(this.documents());
    const place = placeAtGap(files, indexJourney(files), gap);
    return (
      place && {
        segmentProfileId: place.segment.segmentProfile.getAttribute('SP_ID') ?? '',
        location: addedLocation(place),
      }
    );
  }

  /** Adds the draft at the gap above JourneyPoint `gap`. A refused add changes nothing. */
  addJourneyPoint(draft: JourneyPointDraft, gap: number): AddResult {
    return this.applyChange(
      (files, entries) => addJourneyPoint(draft, files, entries, gap, secureRandom),
      (result) => result.ok,
    );
  }

  /**
   * Stages the given Source files as one upload. Lint decides what each Source file yields.
   * Staging changes nothing in the Journey. It replaces an upload that is already staged.
   */
  async stageUpload(files: readonly File[]): Promise<void> {
    const upload = ++this.uploadCount;
    const read = await Promise.all(files.map(readSourceFile));
    if (upload === this.uploadCount) {
      this.stagedUpload.set(read);
    }
  }

  /**
   * Takes one Source file out of the staged upload, by its position in the upload. Every Journey
   * file that the Source file yields leaves the Upload preview with it.
   */
  removeFromUpload(sourceIndex: number): void {
    this.stagedUpload.update((staged) => staged?.filter((_, index) => index !== sourceIndex));
  }

  /** Drops the staged upload, and an upload that is still being read. The Journey stays as it is. */
  discardUpload(): void {
    this.trainCharacteristicsUploadStart = undefined;
    this.uploadCount += 1;
    this.stagedUpload.set(undefined);
  }

  /**
   * Adds the staged upload to the Journey as the Upload preview announced, then lints the Journey
   * at once. The files that import keeps out leave no record. Does nothing when no file would
   * enter the Journey.
   */
  async confirmUpload(): Promise<void> {
    const result = this.stagedResult();
    const uploadStart = this.trainCharacteristicsUploadStart;
    this.trainCharacteristicsUploadStart = undefined;
    this.stagedUpload.set(undefined);
    if (!result || result.preview.every((row) => row.effect === 'skipped')) {
      return;
    }
    const before = this.trainCharacteristics();
    this.baselines.set(result.journey.baselines);
    this.importLog.set(result.log);
    this.setDocuments(result.journey.documents);
    if (uploadStart !== undefined) {
      this.referUploadedTrainCharacteristics(before, uploadStart);
    }
    clearTimeout(this.lintTimer);
    await this.lintNow();
  }

  /**
   * Creates the Journey files of the Add Journey files form, each with an empty Baseline, then
   * lints the Journey. A JourneyProfile of the Journey gets a SegmentProfileReference for each new
   * SegmentProfile in the same change. A refused request changes nothing.
   */
  createJourneyFiles(request: NewJourneyFiles): CreateResult {
    const result = createJourneyFiles(
      { documents: this.copyDocuments(), baselines: this.baselines() },
      request,
    );
    if (!result.ok) {
      return result;
    }
    this.baselines.set(result.journey.baselines);
    this.setDocuments(result.journey.documents);
    clearTimeout(this.lintTimer);
    void this.lintNow();
    return { ok: true };
  }

  /**
   * Remembers the uncovered range that the user uploads a TrainCharacteristics for. When the next
   * confirmed upload brings a TrainCharacteristics that was not in the Journey, a
   * TrainCharacteristicsRef on the first SegmentProfileReference of the range refers to it. A
   * discarded upload forgets the range. Other ranges need no ref, so they are not remembered.
   */
  awaitTrainCharacteristicsUpload(range: TrainCharacteristicsRange): void {
    this.trainCharacteristicsUploadStart = range.kind === 'uncovered' ? range.start : undefined;
  }

  /**
   * Creates the TrainCharacteristics of the range, with an empty Baseline and an empty
   * `TC_Features`. A missing one gets the identity the ref asks for. For an uncovered range it
   * gets a new `TC_ID`, and a TrainCharacteristicsRef on the first SegmentProfileReference of the
   * range refers to it. Its `TC_RU_ID` is the ref's, or the one the Add Journey files form
   * suggests.
   */
  createTrainCharacteristics(range: TrainCharacteristicsRange): void {
    const copies = this.copyDocuments();
    const baselines = new Map(this.baselines());
    const suggestedRuId = this.suggestedCompanyIds().ruId;
    if (range.kind === 'referenced') {
      if (range.fileName !== undefined) {
        return;
      }
      addTrainCharacteristicsFile(copies, baselines, {
        ...range.ref,
        ruId: range.ref.ruId || suggestedRuId,
      });
    } else {
      const journeyProfile = sortJourneyFiles(copies).journeyProfile;
      // A JourneyProfile without SegmentProfileReferences has nowhere to refer from.
      if (!journeyProfile || range.start >= range.end) {
        return;
      }
      const identity = {
        id: generateTrainCharacteristicsId(secureRandom),
        versionMajor: NEW_PROFILE_VERSION,
        versionMinor: NEW_PROFILE_VERSION,
        ruId: suggestedRuId,
      };
      addTrainCharacteristicsFile(copies, baselines, identity);
      addTrainCharacteristicsRef(journeyProfile, range.start, identity);
    }
    this.baselines.set(baselines);
    this.commitEdit(copies);
  }

  /**
   * Sets a value of the TrainCharacteristics in the file: a `TC_Features` attribute, removed when
   * the value is empty, or the `TC_RU_ID`. The caller has checked the value against its type.
   */
  setTrainCharacteristicsValue(
    fileName: string,
    field: TrainCharacteristicsField,
    value: string,
  ): void {
    const copies = this.copyDocuments();
    const document = copies.find(
      (candidate) => candidate.fileName === fileName && candidate.root === 'TrainCharacteristics',
    );
    if (document) {
      setTrainCharacteristicsValue(document, field, value);
      this.commitEdit(copies);
    }
  }

  /** Removes every Journey file, Baseline and edit, and the staged upload. */
  clear(): void {
    this.discardUpload();
    clearTimeout(this.lintTimer);
    this.baselines.set(new Map());
    this.importLog.set(new Map());
    this.setDocuments([]);
    this.lintRun.set({ revision: this.revision(), result: NO_PROBLEMS });
  }

  /** The text of the Journey file as exported now. Nothing if no Journey file has the name. */
  journeyFileText(fileName: string): string | undefined {
    return this.currentTexts().get(fileName);
  }

  /** The text of the file before the edits and as exported now. Nothing if no file has the key. */
  reviewTexts(key: string): { readonly before: string; readonly after: string } | undefined {
    const before = this.baselines().get(key);
    const after = this.currentTexts().get(key);
    return before === undefined || after === undefined ? undefined : { before, after };
  }

  /**
   * Lints every Journey file as it would be exported. Every file has an entry in the problems by
   * file name. It rejects when lint itself fails, which is not a problem of a file.
   */
  lintJourney(): Promise<LintResult> {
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

  /**
   * Sets stop, skip or pass on the JourneyProfile constraint of this Service Point. Only a stop has
   * a Stop type, so a skip or a pass loses every `StopType` in the same edit. The times stay.
   */
  setStopSkipPass(key: string, value: StopSkipPass): void {
    this.editServicePoint(key, (entry) => {
      setStopSkipPass(entry, value);
      if (!canHaveStopType(value)) {
        removeStopType(entry.nodes.constraint, 'all');
      }
    });
  }

  /** Gives a stop without a Stop type a commercial stop. Does nothing on a skip or a pass. */
  addStopType(key: string): void {
    this.editServicePoint(key, (entry) => addStopType(entry.nodes.constraint));
  }

  /** Changes the Stop type of a stop. Does nothing on a Service Point without one. */
  setStopType(key: string, stopType: StopType): void {
    this.editServicePoint(key, (entry) => setStopType(entry.nodes.constraint, stopType));
  }

  /**
   * Removes the Stop type, which is the first `StopType`. `StoppingPointInformation` goes with it
   * once it holds nothing else.
   */
  removeStopType(key: string): void {
    this.editServicePoint(key, (entry) => removeStopType(entry.nodes.constraint, 'first'));
  }

  /**
   * Sets one of the four times of the Service Point to the instant, in milliseconds since 1970 UTC,
   * or clears it when undefined. No other time changes.
   */
  setTime(key: string, field: TimeField, instant: number | undefined): void {
    this.editServicePoint(key, (entry) => setTime(entry.nodes.constraint, field, instant));
  }

  /**
   * Changes the location code of the Service Point's TimingPoint and TAF_TAP_Location, and nothing
   * in another SegmentProfile. Returns why it refused, and then changes nothing.
   */
  setLocationCode(key: string, code: LocationCode): LocationCodeRefusal | undefined {
    return this.editServicePoint(key, (entry) => setLocationCode(entry, code));
  }

  /**
   * Changes the TP_ID of the Service Point's TimingPoint and of the constraint of its Row. The
   * Row gets a new key, which the result carries. A refused edit changes nothing. Undefined when
   * no Service Point has the key.
   */
  setTimingPointId(key: string, timingPointId: string): TimingPointIdResult | undefined {
    const next = completeTimingPointId(timingPointId);
    if (!next) {
      return { ok: false, refusal: { reason: 'timingPointIdBlank' } };
    }
    let segmentProfileId: string | undefined;
    const refusal = this.editServicePoint(key, (entry) => {
      segmentProfileId = entry.point.segmentProfileId;
      return setTimingPointId(entry, next);
    });
    if (refusal) {
      return { ok: false, refusal };
    }
    return segmentProfileId === undefined
      ? undefined
      : { ok: true, key: servicePointKey(segmentProfileId, next) };
  }

  /**
   * Replaces the Kilometre references of a JourneyPoint, which are the reference points at its
   * location. A new value gets a reference point, a value that is gone loses it. Changes no
   * location.
   */
  setKilometreReferences(key: string, values: readonly number[]): void {
    this.edit(key, (entry) => setKilometreReferences(entry, values));
  }

  /** Sets the location of a JourneyPoint, in metres within its SegmentProfile. */
  setLocation(key: string, location: number): void {
    this.edit(key, (entry) => setLocation(entry, location));
  }

  /**
   * Moves a JourneyPoint to a new position in the Journey view, counted as in the list after the
   * move. It lands where it was dropped: inside its SegmentProfile it takes that location slot,
   * in another SegmentProfile the Redistribution makes room. Returns why a move to another
   * SegmentProfile was refused, and then changes nothing.
   */
  moveJourneyPoint(key: string, toIndex: number): MoveRefusal | undefined {
    return this.edit(key, (entry, _files, entries) => moveJourneyPoint(entry, entries, toIndex));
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
    return entry && previewDelete(entry);
  }

  /**
   * Deletes a Service Point or Signal from every file it is in. A TAF_TAP_Location that another
   * TimingPoint of the same SegmentProfile still refers to stays. An unknown key changes nothing.
   */
  deleteJourneyPoint(key: string): void {
    this.edit(key, (entry, _files, entries) => deleteJourneyPoint(entry, entries));
  }

  /**
   * Runs an edit of the JourneyPoint with the key, unless the edit returns a refusal. Does nothing
   * when no JourneyPoint has the key.
   */
  private edit<R>(
    key: string,
    change: (
      entry: IndexedJourneyPoint,
      files: JourneyFiles,
      entries: readonly IndexedJourneyPoint[],
    ) => R | undefined,
  ): R | undefined {
    const outcome = this.applyChange(
      (files, entries) => {
        const entry = entries.find((candidate) => candidate.point.key === key);
        return entry && { refusal: change(entry, files, entries) };
      },
      (result) => result !== undefined && result.refusal === undefined,
    );
    return outcome?.refusal;
  }

  /**
   * Runs a change on copies of the documents. When `accepted` takes its result, the last Service
   * Point keeps `End_of_Journey` and the copies are stored. Earlier sets of documents never change.
   */
  private applyChange<R>(
    change: (files: JourneyFiles, entries: readonly IndexedJourneyPoint[]) => R,
    accepted: (result: R) => boolean,
  ): R {
    const copies = this.copyDocuments();
    const files = sortJourneyFiles(copies);
    const entries = indexJourney(files);
    const before = servicePointOrder(entries);
    const result = change(files, entries);
    if (accepted(result)) {
      keepEndOfJourney(files, before);
      this.commitEdit(copies);
    }
    return result;
  }

  /**
   * Refers to the first TrainCharacteristics by file name that the upload brought, from the
   * SegmentProfileReference at the index. Nothing happens when it brought none.
   */
  private referUploadedTrainCharacteristics(
    before: readonly TrainCharacteristics[],
    segmentIndex: number,
  ): void {
    const added = this.trainCharacteristics().find(
      (candidate) => !before.some((old) => sameTrainCharacteristics(old, candidate)),
    );
    const copies = this.copyDocuments();
    const journeyProfile = sortJourneyFiles(copies).journeyProfile;
    if (added && journeyProfile) {
      addTrainCharacteristicsRef(journeyProfile, segmentIndex, added);
      this.setDocuments(copies);
    }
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
   * A run in which lint itself failed keeps no result.
   */
  private async lintNow(): Promise<void> {
    const revision = this.revision();
    const result = await this.lintJourney().catch(() => undefined);
    if (revision === this.revision()) {
      this.lintRun.set({ revision, result });
    }
  }

  private copyDocuments(): JourneyFile[] {
    return this.documents().map((document) => ({
      ...document,
      xml: document.xml.cloneNode(true) as Document,
    }));
  }

  private editServicePoint<R>(
    key: string,
    change: (entry: ServicePointEntry) => R | undefined,
  ): R | undefined {
    return this.edit(key, (entry) => ('nodes' in entry ? change(entry) : undefined));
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
