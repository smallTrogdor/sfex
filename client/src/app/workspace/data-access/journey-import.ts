import type { DiagnosticCounts, ReviewProblem, SourceFileSummary } from '../domain';
import { sortJourneyFiles } from './journey-files';
import type { ReadResult, JourneyFile } from './sfera-file';
import { children, childText, firstChild, sameSegmentProfile } from './sfera-xml-lookup';

/** What an upload made of the files, read once at upload. */
export interface JourneyImport {
  readonly files: readonly SourceFileSummary[];
  /** The Journey files that entered the Journey, in upload order. */
  readonly documents: readonly JourneyFile[];
  /** For each row of `files`, the index of its Journey file in `documents`, if it entered. */
  readonly documentIndexes: readonly (number | undefined)[];
  /** The operational train number of the JourneyProfile. */
  readonly trainNumber?: string;
}

/** One uploaded file as read. */
export interface UploadedFile {
  readonly size: number;
  readonly result: ReadResult;
}

/**
 * Turns the uploaded files into the Journey. The last JourneyProfile replaces every earlier one,
 * and every other Journey file enters the Journey.
 */
export function summarizeImport(uploads: readonly UploadedFile[]): JourneyImport {
  const read = uploads.flatMap(({ result }) => (result.ok ? [result.document] : []));
  const journeyProfile = [...read].reverse().find((document) => document.root === 'JourneyProfile');
  const documents = read.filter(
    (document) => document.root !== 'JourneyProfile' || document === journeyProfile,
  );
  const references = journeyProfile
    ? children(journeyProfile.xml.documentElement, 'SegmentProfileReference')
    : [];
  const documentIndexes: (number | undefined)[] = [];
  const files = uploads.map(({ size, result }): SourceFileSummary => {
    if (!result.ok) {
      documentIndexes.push(undefined);
      return { ...result.skipped, size, status: 'skipped' };
    }
    const { document } = result;
    const index = documents.indexOf(document);
    documentIndexes.push(index === -1 ? undefined : index);
    const file = { fileName: document.fileName, size, root: document.root };
    if (index === -1) {
      return {
        ...file,
        status: 'replaced',
        reason: { kind: 'replaced', by: journeyProfile?.fileName ?? '' },
      };
    }
    const segmentIndex =
      document.root === 'SegmentProfile' ? referenceIndex(references, document) : undefined;
    return segmentIndex === undefined
      ? { ...file, status: 'inJourney' }
      : { ...file, status: 'inJourney', segmentIndex };
  });
  return {
    files,
    documents,
    documentIndexes,
    trainNumber: trainNumber(sortJourneyFiles(documents).journeyProfile),
  };
}

/** The rows with what lint reports on their Journey files. Rows without a Journey file stay. */
export function countDiagnostics(
  journeyImport: JourneyImport,
  problems: ReadonlyMap<string, readonly ReviewProblem[]>,
): readonly SourceFileSummary[] {
  return journeyImport.files.map((file, row) => {
    const index = journeyImport.documentIndexes[row];
    const found = index === undefined ? undefined : problems.get(String(index));
    return found ? { ...file, diagnostics: counts(found) } : file;
  });
}

function counts(problems: readonly ReviewProblem[]): DiagnosticCounts {
  const errors = problems.filter((problem) => problem.severity === 'error').length;
  return { errors, warnings: problems.length - errors };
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
