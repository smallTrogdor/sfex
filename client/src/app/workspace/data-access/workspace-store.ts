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
import { moveJourneyPoint, moveSegmentBoundary } from './journey-move';
import {
  documentsToExport,
  insertSegmentProfile,
  removeSegmentProfile,
} from './journey-segment-profiles';
import { sortJourneyFiles, type JourneyFiles } from './journey-files';
import {
  indexJourney,
  projectJourney,
  projectSegmentProfiles,
  type IndexedJourneyPoint,
} from './journey-projection';
import { lintTexts, type ReviewFile } from './review';
import { readSferaFile, writeSferaFile, type SferaDocument, type SkippedFile } from './sfera-file';

/** The one owner of the uploaded documents of the Journey. */
@Injectable()
export class WorkspaceStore {
  private readonly documents = signal<readonly SferaDocument[]>([]);
  private readonly skipped = signal<readonly SkippedFile[]>([]);
  /**
   * The text of each document right after the upload, in the order of `documents`. Review compares
   * against this and not against the uploaded text, so the start tags that the DOM joins into one
   * line do not show up as the user's edits.
   */
  private readonly baselines = signal<readonly string[]>([]);
  /**
   * The documents as the export writes them. The documents of the upload keep their order and come
   * first, so index n here is the baseline n. Inserted SegmentProfiles follow them.
   */
  private readonly exportedDocuments = computed(() => documentsToExport(this.documents()));
  /** The text of each document as exported. Nothing reads it, and nothing serializes, outside Review. */
  private readonly currentTexts = computed(() => this.exportedDocuments().map(writeSferaFile));
  private uploadCount = 0;

  /** The JourneyPoints of the Journey, in journey order. */
  readonly journeyPoints = computed(() => projectJourney(sortJourneyFiles(this.documents())));
  /** The SegmentProfileReferences of the JourneyProfile, in JourneyProfile order. */
  readonly segmentProfiles = computed(() =>
    projectSegmentProfiles(sortJourneyFiles(this.documents())),
  );
  readonly skippedFiles = this.skipped.asReadonly();
  readonly journeyLoaded = computed(() => this.documents().length > 0);
  /**
   * Every file the export writes: the uploaded files in upload order, with whether they differ
   * from the upload, then the inserted SegmentProfiles that export. An inserted file has no
   * baseline, so it always counts as changed.
   */
  readonly reviewFiles = computed<readonly ReviewFile[]>(() => {
    const texts = this.currentTexts();
    const baselines = this.baselines();
    return this.exportedDocuments().map(({ fileName, root }, index) => {
      const inserted = index >= baselines.length;
      return {
        key: String(index),
        fileName,
        root,
        inserted,
        changed: inserted || texts[index] !== baselines[index],
      };
    });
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
    }
    return result;
  }

  /** Replaces the whole Journey with the given files. */
  async upload(files: readonly File[]): Promise<void> {
    const upload = ++this.uploadCount;
    const texts = await Promise.all(files.map((file) => file.text()));
    if (upload !== this.uploadCount) {
      return;
    }
    const documents: SferaDocument[] = [];
    const skipped: SkippedFile[] = [];
    files.forEach((file, index) => {
      const result = readSferaFile(file.name, texts[index]);
      if (result.ok) {
        documents.push(result.document);
      } else {
        skipped.push(result.skipped);
      }
    });
    this.documents.set(documents);
    this.baselines.set(documents.map(writeSferaFile));
    this.skipped.set(skipped);
  }

  /**
   * The text of the file before the edits and as exported now. An inserted SegmentProfile has an
   * empty text before. Nothing if no file has the key.
   */
  reviewTexts(key: string): { readonly before: string; readonly after: string } | undefined {
    const index = Number(key);
    const after = this.currentTexts()[index];
    return after === undefined ? undefined : { before: this.baselines()[index] ?? '', after };
  }

  /**
   * Lints every file as it would be exported, and returns the problems by file key. Every file
   * has an entry. It rejects when lint itself fails, which is not a problem of a file.
   */
  lintJourney(): Promise<ReadonlyMap<string, readonly ReviewProblem[]>> {
    return lintTexts(this.currentTexts().map((text, index) => ({ key: String(index), text })));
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
   * move. It gets the midpoint location of its new neighbours, in their SegmentProfile.
   */
  moveJourneyPoint(key: string, toIndex: number): void {
    this.edit(key, (entry, files, entries) => moveJourneyPoint(entry, entries, toIndex, files));
  }

  /**
   * Drags the Segment boundary above SegmentProfileReference `segmentIndex` past `cards` cards. A
   * negative count moves JourneyPoints up to this SegmentProfile, a positive one down to the
   * SegmentProfile above. `SP_Length` stays. Returns how many JourneyPoints moved. The first
   * Segment boundary and one next to a SegmentProfile that was not uploaded move nothing.
   */
  moveSegmentBoundary(segmentIndex: number, cards: number): number {
    const copies = this.copyDocuments();
    const files = sortJourneyFiles(copies);
    const moved = moveSegmentBoundary(indexJourney(files), files, segmentIndex, cards);
    if (moved > 0) {
      this.documents.set(copies);
    }
    return moved;
  }

  /**
   * Inserts an empty SegmentProfile of `length` whole metres, above the SegmentProfileReference at
   * `position`, or last when `position` is the count. A blank name leaves `SP_Name` out. Returns
   * its `SP_ID`. A refused insert changes nothing and returns nothing.
   */
  insertSegmentProfile(position: number, length: number, name: string): string | undefined {
    const copies = this.copyDocuments();
    const inserted = insertSegmentProfile(
      sortJourneyFiles(copies),
      position,
      length,
      name,
      secureRandom,
    );
    if (!inserted) {
      return undefined;
    }
    this.documents.set([...copies, inserted]);
    return inserted.xml.documentElement.getAttribute('SP_ID') ?? undefined;
  }

  /**
   * Removes a SegmentProfile that was inserted since the last upload, with its SegmentProfileReference.
   * Its JourneyPoints join the SegmentProfile above, or the one below when it is the first.
   * Returns whether it removed one. An uploaded or unknown SegmentProfile changes nothing.
   */
  removeSegmentProfile(segmentProfileId: string): boolean {
    const copies = this.copyDocuments();
    const removed = removeSegmentProfile(sortJourneyFiles(copies), segmentProfileId);
    if (!removed) {
      return false;
    }
    this.documents.set(copies.filter((document) => document !== removed));
    return true;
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
      this.documents.set(copies);
    }
    return refusal;
  }

  private copyDocuments(): SferaDocument[] {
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
    const documents = this.exportedDocuments();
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

function secureRandom(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}
