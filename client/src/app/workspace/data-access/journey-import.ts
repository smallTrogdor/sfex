import type { SourceFileImport } from 'sfex-lint';
import {
  journeyFileIdentity,
  type DiagnosticCounts,
  type ImportRow,
  type ReviewProblem,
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

/** What import recorded about a Journey file when it entered the Journey. */
export type EnteredRecord = Pick<
  ImportRow,
  'sourceFile' | 'size' | 'sferaVersion' | 'replaced' | 'renamedFrom' | 'dropped'
>;

/** What every upload since the Journey was last cleared made of its Source files. */
export interface ImportLog {
  /** The record of each Journey file of the Journey, by file name. */
  readonly entered: ReadonlyMap<string, EnteredRecord>;
  /** The rows of the files that import kept out of the Journey, in upload order. */
  readonly keptOut: readonly ImportRow[];
}

export const EMPTY_IMPORT_LOG: ImportLog = { entered: new Map(), keptOut: [] };

/** A Journey file of the upload on its way into the Journey. */
interface Entering {
  readonly source: ReadSourceFile;
  readonly file: JourneyFile;
  readonly size: number;
  readonly identity: string;
}

/**
 * Adds the Journey files of an upload to the Journey. Within the upload, a later Journey file
 * replaces an earlier one with the same identity. Each remaining Journey file replaces the one
 * with its identity in the Journey and takes its place, or goes at the end. A Journey file whose
 * name another Journey file has gets `_<n>` before its extension. Every entering Journey file
 * gets its serialized content as its Baseline.
 *
 * `currentTexts` is the text of each Journey file as exported now, by file name. A replaced file
 * whose text differs from its Baseline had edits, and its record says so.
 */
export function addToJourney(
  journey: JourneyContent,
  log: ImportLog,
  currentTexts: ReadonlyMap<string, string>,
  uploads: readonly ReadSourceFile[],
): { readonly journey: JourneyContent; readonly log: ImportLog } {
  const keptOut = [...log.keptOut];
  const entering: Entering[] = [];
  const dropped = new Map<ReadSourceFile, readonly string[]>();
  /** The dropped content of the Source file, for the first row of that Source file only. */
  const takeDropped = (source: ReadSourceFile): Pick<ImportRow, 'dropped'> => {
    const names = dropped.get(source);
    dropped.delete(source);
    return names ? { dropped: names } : {};
  };

  for (const source of uploads) {
    const { result } = source;
    const stated = statedVersion(result);
    const skippedRow = (skipReason: ImportRow['skipReason']): ImportRow => ({
      sourceFile: source.fileName,
      ...(result.root === undefined ? {} : { root: result.root }),
      size: source.size,
      status: 'skipped',
      skipReason,
      ...stated,
    });
    if (result.kind === 'skipped') {
      keptOut.push(skippedRow(result.reason));
      continue;
    }
    const files = result.journeyFiles.map(({ fileName, root, content }) =>
      parseJourneyFile(fileName, root, content),
    );
    const parsed = files.filter((file) => file !== undefined);
    if (parsed.length < files.length) {
      keptOut.push(skippedRow({ kind: 'notWellFormed' }));
      continue;
    }
    if (result.dropped.length > 0) {
      dropped.set(source, result.dropped);
    }
    for (const skipped of result.skippedJourneyFiles) {
      keptOut.push({
        fileName: skipped.fileName,
        root: skipped.root,
        sourceFile: source.fileName,
        status: 'outOfJourney',
        skippedStatus: skipped.status,
        ...stated,
        ...takeDropped(source),
      });
    }
    parsed.forEach((file, index) =>
      entering.push({
        source,
        file,
        size: result.journeyFiles[index].content.length,
        identity: identity(file),
      }),
    );
  }

  const last = new Map(entering.map((candidate, index) => [candidate.identity, index]));
  const remaining = entering.filter((candidate, index) => {
    const winner = entering[last.get(candidate.identity) ?? index];
    if (winner !== candidate) {
      keptOut.push({
        fileName: candidate.file.fileName,
        root: candidate.file.root,
        sourceFile: candidate.source.fileName,
        size: candidate.size,
        status: 'outOfJourney',
        replacedBy: winner.file.fileName,
        ...statedVersion(candidate.source.result),
        ...takeDropped(candidate.source),
      });
    }
    return winner === candidate;
  });

  const documents = [...journey.documents];
  const baselines = new Map(journey.baselines);
  const entered = new Map(log.entered);
  for (const { source, file, size, identity: id } of remaining) {
    const index = documents.findIndex((document) => identity(document) === id);
    const replaced = index === -1 ? undefined : documents[index];
    const taken = new Set(
      documents.filter((_, other) => other !== index).map((document) => document.fileName),
    );
    const fileName = uniqueName(file.fileName, taken);
    const placed = fileName === file.fileName ? file : { ...file, fileName };
    if (replaced) {
      documents[index] = placed;
      baselines.delete(replaced.fileName);
      entered.delete(replaced.fileName);
    } else {
      documents.push(placed);
    }
    baselines.set(fileName, writeSferaFile(placed));
    entered.set(fileName, {
      sourceFile: source.fileName,
      size,
      ...statedVersion(source.result),
      ...(replaced && {
        replaced: {
          fileName: replaced.fileName,
          edited: currentTexts.get(replaced.fileName) !== journey.baselines.get(replaced.fileName),
        },
      }),
      ...(fileName !== file.fileName && { renamedFrom: file.fileName }),
      ...takeDropped(source),
    });
  }

  return { journey: { documents, baselines }, log: { entered, keptOut } };
}

/**
 * The rows of the Import summary: each Journey file of the Journey in the Journey's order, with
 * what lint reports on it now, then the files that import kept out.
 */
export function importRows(
  documents: readonly JourneyFile[],
  log: ImportLog,
  problems: ReadonlyMap<string, readonly ReviewProblem[]> | undefined,
): readonly ImportRow[] {
  const references = children(
    sortJourneyFiles(documents).journeyProfile?.xml.documentElement,
    'SegmentProfileReference',
  );
  const inJourney = documents.map(({ fileName, root, xml }): ImportRow => {
    const segmentIndex =
      root === 'SegmentProfile'
        ? references.findIndex((reference) => sameSegmentProfile(reference, xml.documentElement))
        : -1;
    const found = problems?.get(fileName);
    return {
      fileName,
      root,
      status: 'inJourney',
      sourceFile: fileName,
      ...log.entered.get(fileName),
      ...(segmentIndex === -1 ? {} : { segmentIndex }),
      ...(found ? { diagnostics: counts(found) } : {}),
    };
  });
  return [...inJourney, ...log.keptOut];
}

/** The SFERA version a message states. A message can state an empty version, which says nothing. */
function statedVersion({ sferaVersion }: SourceFileImport): Pick<ImportRow, 'sferaVersion'> {
  return sferaVersion ? { sferaVersion } : {};
}

/** What identifies a Journey file in the Journey. A rename keeps the name it was uploaded under. */
function identity({ root, uploadedName, xml }: JourneyFile): string {
  return journeyFileIdentity(root, uploadedName, (name) => xml.documentElement.getAttribute(name));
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
