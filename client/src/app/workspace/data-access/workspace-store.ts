import { computed, Injectable, signal } from '@angular/core';
import { zipJourney, type JourneyArchive } from './journey-archive';
import { sortJourneyFiles } from './journey-files';
import { projectJourney } from './journey-projection';
import { readSferaFile, writeSferaFile, type SferaDocument, type SkippedFile } from './sfera-file';

/** The one owner of the uploaded documents of the Journey. */
@Injectable()
export class WorkspaceStore {
  private readonly documents = signal<readonly SferaDocument[]>([]);
  private readonly skipped = signal<readonly SkippedFile[]>([]);
  private uploadCount = 0;

  /** The Service Points and Signals of the Journey, in journey order. */
  readonly rows = computed(() => projectJourney(sortJourneyFiles(this.documents())));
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
