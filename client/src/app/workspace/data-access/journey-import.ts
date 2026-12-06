import type { ImportedFile, ImportedFileReason } from '../domain';
import { sortJourneyFiles } from './journey-files';
import type { ReadResult, SferaDocument } from './sfera-file';
import { children, childText, firstChild, sameSegmentProfile } from './sfera-xml-lookup';

/** What an upload made of the files, read once at upload. */
export interface JourneyImport {
  readonly files: readonly ImportedFile[];
  /** The SP_IDs of the SegmentProfileReferences without an uploaded SegmentProfile, in journey order. */
  readonly missingSegmentProfiles: readonly string[];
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
  const files = uploads.map(({ size, result }): ImportedFile => {
    if (!result.ok) {
      const { skipped } = result;
      return skipped.reason === 'notWellFormed'
        ? { fileName: skipped.fileName, size, status: 'skipped', reason: { kind: 'notWellFormed' } }
        : {
            fileName: skipped.fileName,
            size,
            root: skipped.root,
            status: 'skipped',
            reason: { kind: 'unsupportedRoot', root: skipped.root },
          };
    }
    const { document } = result;
    const file = { fileName: document.fileName, size, root: document.root };
    const unused = (reason: ImportedFileReason): ImportedFile => ({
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
        const order = referenceIndex(references, document);
        return order === undefined
          ? unused({ kind: 'unreferencedSegmentProfile' })
          : { ...file, status: 'used', order };
      }
    }
  });
  const missingSegmentProfiles = references
    .filter(
      (reference) =>
        !segmentProfiles.some((segmentProfile) =>
          sameSegmentProfile(reference, segmentProfile.xml.documentElement),
        ),
    )
    .map((reference) => reference.getAttribute('SP_ID') ?? '');
  return { files, missingSegmentProfiles, trainNumber: trainNumber(journeyProfile) };
}

function referenceIndex(
  references: readonly Element[],
  segmentProfile: SferaDocument,
): number | undefined {
  const index = references.findIndex((reference) =>
    sameSegmentProfile(reference, segmentProfile.xml.documentElement),
  );
  return index === -1 ? undefined : index;
}

function trainNumber(journeyProfile: SferaDocument | undefined): string | undefined {
  const trainIdentification = firstChild(
    journeyProfile?.xml.documentElement,
    'TrainIdentification',
  );
  return childText(firstChild(trainIdentification, 'OTN_ID'), 'teltsi_OperationalTrainNumber');
}
