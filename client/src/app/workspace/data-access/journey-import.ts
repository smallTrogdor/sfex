import type { SourceFileSummary, SourceFileReason } from '../domain';
import { sortJourneyFiles } from './journey-files';
import type { ReadResult, JourneyFile } from './sfera-file';
import { children, childText, firstChild, sameSegmentProfile } from './sfera-xml-lookup';

/** What an upload made of the files, read once at upload. */
export interface JourneyImport {
  readonly files: readonly SourceFileSummary[];
  /** The SP_IDs of the Unresolved SegmentProfileReferences, in journey order. */
  readonly unresolvedReferences: readonly string[];
  /** The operational train number of the JourneyProfile. */
  readonly trainNumber?: string;
}

/** One uploaded file as read. */
export interface UploadedFile {
  readonly size: number;
  readonly result: ReadResult;
}

export function summarizeImport(uploads: readonly UploadedFile[]): JourneyImport {
  const documents = uploads.flatMap(({ result }) => (result.ok ? [result.document] : []));
  const { journeyProfile, segmentProfiles, trainCharacteristics } = sortJourneyFiles(documents);
  const references = journeyProfile
    ? children(journeyProfile.xml.documentElement, 'SegmentProfileReference')
    : [];
  const files = uploads.map(({ size, result }): SourceFileSummary => {
    if (!result.ok) {
      return { ...result.skipped, size, status: 'skipped' };
    }
    const { document } = result;
    const file = { fileName: document.fileName, size, root: document.root };
    const unused = (reason: SourceFileReason): SourceFileSummary => ({
      ...file,
      status: 'unused',
      reason,
    });
    switch (document.root) {
      case 'JourneyProfile':
        return document === journeyProfile
          ? { ...file, status: 'used' }
          : unused({ kind: 'secondJourneyProfile' });
      case 'TrainCharacteristics':
        return document === trainCharacteristics
          ? { ...file, status: 'used' }
          : unused({ kind: 'secondTrainCharacteristics' });
      case 'SegmentProfile': {
        if (!journeyProfile) {
          return { ...file, status: 'used' };
        }
        const segmentIndex = referenceIndex(references, document);
        return segmentIndex === undefined
          ? unused({ kind: 'unreferencedSegmentProfile' })
          : { ...file, status: 'used', segmentIndex };
      }
    }
  });
  const unresolvedReferences = references
    .filter(
      (reference) =>
        !segmentProfiles.some((segmentProfile) =>
          sameSegmentProfile(reference, segmentProfile.xml.documentElement),
        ),
    )
    .map((reference) => reference.getAttribute('SP_ID') ?? '');
  return { files, unresolvedReferences, trainNumber: trainNumber(journeyProfile) };
}

function referenceIndex(
  references: readonly Element[],
  segmentProfile: JourneyFile,
): number | undefined {
  const index = references.findIndex((reference) =>
    sameSegmentProfile(reference, segmentProfile.xml.documentElement),
  );
  return index === -1 ? undefined : index;
}

function trainNumber(journeyProfile: JourneyFile | undefined): string | undefined {
  const trainIdentification = firstChild(
    journeyProfile?.xml.documentElement,
    'TrainIdentification',
  );
  return childText(firstChild(trainIdentification, 'OTN_ID'), 'teltsi_OperationalTrainNumber');
}
