// The browser entry, because the unit-test build would otherwise pick the Node entry.
import { strToU8, zipSync } from 'fflate/browser';

/** A zip file of the Journey, ready to save. */
export interface JourneyArchive {
  readonly fileName: string;
  readonly blob: Blob;
}

export interface ArchiveEntry {
  readonly fileName: string;
  readonly text: string;
}

export function zipJourney(fileName: string, entries: readonly ArchiveEntry[]): JourneyArchive {
  const zipped = zipSync(
    Object.fromEntries(entries.map((entry) => [entry.fileName, strToU8(entry.text)])),
  );
  return { fileName, blob: new Blob([zipped], { type: 'application/zip' }) };
}

/** Saves the archive as a browser download. */
export function saveArchive({ fileName, blob }: JourneyArchive): void {
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: fileName });
  link.click();
  // Revoking in the same task can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url));
}
