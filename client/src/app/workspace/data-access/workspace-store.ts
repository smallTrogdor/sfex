import { computed, Injectable, signal } from '@angular/core';
import type { LocationCode, LocationCodeRefusal, StopSkipPass } from '../domain';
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
import { indexJourney, projectJourney, type IndexedJourneyPoint } from './journey-projection';
import { readSferaFile, writeSferaFile, type SferaDocument, type SkippedFile } from './sfera-file';

/** The one owner of the uploaded documents of the Journey. */
@Injectable()
export class WorkspaceStore {
  private readonly documents = signal<readonly SferaDocument[]>([]);
  private readonly skipped = signal<readonly SkippedFile[]>([]);
  private uploadCount = 0;

  /** The Service Points and Signals of the Journey, in journey order. */
  readonly journeyPoints = computed(() => projectJourney(sortJourneyFiles(this.documents())));
  readonly skippedFiles = this.skipped.asReadonly();
  readonly journeyLoaded = computed(() => this.documents().length > 0);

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
    this.skipped.set(skipped);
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

  /** Sets the location of a Service Point or Signal, in metres within its SegmentProfile. */
  setLocation(key: string, location: number): void {
    this.edit(key, (entry) => setLocation(entry, location));
  }

  /**
   * Moves a Service Point or Signal to a new position in the Journey view, counted as in the list
   * after the move. It gets the midpoint location of its new neighbours.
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
    const copies = this.documents().map((document) => ({
      ...document,
      xml: document.xml.cloneNode(true) as Document,
    }));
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
