import type { SourceFileImport } from 'sfex-lint';
import {
  versionKey,
  type DiagnosticCounts,
  type EnteredJourneyFile,
  type ReviewProblem,
  type SourceFileSummary,
} from '../domain';
import { sortJourneyFiles } from './journey-files';
import { parseJourneyFile, writeSferaFile, type JourneyFile } from './sfera-file';
import { children, childText, firstChild, sameSegmentProfile } from './sfera-xml-lookup';

/** One uploaded Source file, as lint read it. */
export interface ReadSourceFile {
  readonly fileName: string;
  readonly size: number;
  readonly result: SourceFileImport;
}

/** The Journey files of the Journey in the Journey's order, and the Baseline of each by file name. */
export interface JourneyContent {
  readonly documents: readonly JourneyFile[];
  readonly baselines: ReadonlyMap<string, string>;
}

/** A Journey file of the upload on its way into the Journey. */
interface Entering {
  readonly row: number;
  readonly file: JourneyFile;
  readonly identity: string;
}

/** A row of the Import summary while import fills it in. */
type RowDraft = { -readonly [K in keyof SourceFileSummary]: SourceFileSummary[K] } & {
  entered: EnteredJourneyFile[];
  superseded: SourceFileSummary['superseded'][number][];
};

/**
 * Adds the Journey files of an upload to the Journey. Within the upload, a later Journey file
 * replaces an earlier one with the same identity. Each remaining Journey file replaces the one
 * with its identity in the Journey and takes its place, or goes at the end. A Journey file whose
 * name another Journey file has gets `_<n>` before its extension. Every entering Journey file
 * gets its serialized content as its Baseline.
 *
 * `currentTexts` is the text of each Journey file as exported now, by file name. A replaced file
 * whose text differs from its Baseline had edits, and its row says so.
 */
export function addToJourney(
  journey: JourneyContent,
  currentTexts: ReadonlyMap<string, string>,
  uploads: readonly ReadSourceFile[],
): { readonly journey: JourneyContent; readonly files: readonly SourceFileSummary[] } {
  const rows: RowDraft[] = [];
  const entering: Entering[] = [];
  uploads.forEach((upload, row) => {
    const { draft, files } = readRow(upload);
    rows.push(draft);
    files.forEach((file) => entering.push({ row, file, identity: identity(file) }));
  });

  const last = new Map(entering.map((candidate, index) => [candidate.identity, index]));
  const remaining = entering.filter((candidate, index) => {
    const winner = entering[last.get(candidate.identity) ?? index];
    if (winner !== candidate) {
      rows[candidate.row].superseded.push({
        fileName: candidate.file.fileName,
        root: candidate.file.root,
        by: winner.file.fileName,
      });
    }
    return winner === candidate;
  });

  const documents = [...journey.documents];
  const baselines = new Map(journey.baselines);
  for (const { row, file, identity: id } of remaining) {
    const index = documents.findIndex((document) => identity(document) === id);
    const replaced = index === -1 ? undefined : documents[index];
    const taken = new Set(
      documents.filter((_, other) => other !== index).map((document) => document.fileName),
    );
    const fileName = uniqueName(file.fileName, taken);
    const entered = fileName === file.fileName ? file : { ...file, fileName };
    if (replaced) {
      documents[index] = entered;
      baselines.delete(replaced.fileName);
    } else {
      documents.push(entered);
    }
    baselines.set(fileName, writeSferaFile(entered));
    rows[row].entered.push({
      fileName,
      root: file.root,
      ...(replaced && {
        replaced: {
          fileName: replaced.fileName,
          edited: currentTexts.get(replaced.fileName) !== journey.baselines.get(replaced.fileName),
        },
      }),
      ...(fileName !== file.fileName && { renamedFrom: file.fileName }),
    });
  }

  return {
    journey: { documents, baselines },
    files: rows.map((row) => withStatus(row, documents)),
  };
}

/** The row of an uploaded file and the Journey files it yields, parsed. */
function readRow({ fileName, size, result }: ReadSourceFile): {
  draft: RowDraft;
  files: JourneyFile[];
} {
  const draft: RowDraft = {
    fileName,
    size,
    ...(result.root === undefined ? {} : { root: result.root }),
    // A message can state an empty version, which says nothing.
    ...(result.sferaVersion ? { sferaVersion: result.sferaVersion } : {}),
    status: 'skipped',
    entered: [],
    superseded: [],
    skippedJourneyFiles: [],
    dropped: [],
  };
  if (result.kind === 'skipped') {
    return { draft: { ...draft, skipReason: result.reason }, files: [] };
  }
  const files = result.journeyFiles.map(({ fileName, root, content }) =>
    parseJourneyFile(fileName, root, content),
  );
  if (files.some((file) => file === undefined)) {
    return { draft: { ...draft, skipReason: { kind: 'notWellFormed' } }, files: [] };
  }
  return {
    draft: {
      ...draft,
      skippedJourneyFiles: [...result.skippedJourneyFiles],
      dropped: [...result.dropped],
    },
    files: files as JourneyFile[],
  };
}

/** The row with its status and, for a SegmentProfile, its place in the JourneyProfile. */
function withStatus(row: RowDraft, documents: readonly JourneyFile[]): SourceFileSummary {
  const status =
    row.skipReason !== undefined
      ? 'skipped'
      : row.entered.length > 0
        ? 'inJourney'
        : 'outOfJourney';
  const segmentIndex = firstReferenceIndex(row, documents);
  return { ...row, status, ...(segmentIndex === undefined ? {} : { segmentIndex }) };
}

/**
 * What identifies a Journey file in the Journey. A SegmentProfile or a TrainCharacteristics is
 * identified by its root, id and both versions, which compare as integers. The Journey has one
 * JourneyProfile. Any other Journey file, and a Profile without its id or major version, is
 * identified by its file name.
 */
function identity({ fileName, root, xml }: JourneyFile): string {
  if (root === 'JourneyProfile') {
    return root;
  }
  const prefix = root === 'SegmentProfile' ? 'SP' : root === 'TrainCharacteristics' ? 'TC' : '';
  const element = xml.documentElement;
  const id = element.getAttribute(`${prefix}_ID`);
  const major = element.getAttribute(`${prefix}_VersionMajor`);
  if (prefix === '' || id === null || major === null) {
    return JSON.stringify(['file', fileName]);
  }
  const minor = element.getAttribute(`${prefix}_VersionMinor`);
  return JSON.stringify([root, id, versionKey(major), versionKey(minor)]);
}

/** The name, or the name with `_<n>` before its extension, that no other Journey file has. */
function uniqueName(fileName: string, taken: ReadonlySet<string>): string {
  if (!taken.has(fileName)) {
    return fileName;
  }
  const dot = fileName.lastIndexOf('.');
  const [base, extension] =
    dot > 0 ? [fileName.slice(0, dot), fileName.slice(dot)] : [fileName, ''];
  let n = 2;
  while (taken.has(`${base}_${n}${extension}`)) {
    n += 1;
  }
  return `${base}_${n}${extension}`;
}

/** The first SegmentProfileReference of the JourneyProfile that a SegmentProfile of the row matches. */
function firstReferenceIndex(row: RowDraft, documents: readonly JourneyFile[]): number | undefined {
  const references = children(
    sortJourneyFiles(documents).journeyProfile?.xml.documentElement,
    'SegmentProfileReference',
  );
  const segmentProfiles = row.entered
    .filter((file) => file.root === 'SegmentProfile')
    .flatMap(({ fileName }) => documents.filter((document) => document.fileName === fileName));
  const index = references.findIndex((reference) =>
    segmentProfiles.some((profile) => sameSegmentProfile(reference, profile.xml.documentElement)),
  );
  return index === -1 ? undefined : index;
}

/** The rows with the lint counts summed over the Journey files they let into the Journey. */
export function countDiagnostics(
  files: readonly SourceFileSummary[],
  problems: ReadonlyMap<string, readonly ReviewProblem[]>,
): readonly SourceFileSummary[] {
  return files.map((file) => {
    if (file.entered.length === 0) {
      return file;
    }
    const found = file.entered.flatMap(({ fileName }) => problems.get(fileName) ?? []);
    return { ...file, diagnostics: counts(found) };
  });
}

function counts(problems: readonly ReviewProblem[]): DiagnosticCounts {
  const errors = problems.filter((problem) => problem.severity === 'error').length;
  return { errors, warnings: problems.length - errors };
}

/** The operational train number of the JourneyProfile of the Journey. */
export function trainNumber(documents: readonly JourneyFile[]): string | undefined {
  const trainIdentification = firstChild(
    sortJourneyFiles(documents).journeyProfile?.xml.documentElement,
    'TrainIdentification',
  );
  return childText(firstChild(trainIdentification, 'OTN_ID'), 'teltsi_OperationalTrainNumber');
}
