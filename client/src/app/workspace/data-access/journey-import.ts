import type { SourceFileImport } from 'sfex-lint';
import {
  journeyFileIdentity,
  type DiagnosticCounts,
  type JourneyFileRow,
  type ReviewProblem,
  type SegmentProfileIdentification,
  type UploadPreviewRow,
} from '../domain';
import { sortJourneyFiles } from './journey-files';
import { parseJourneyFile, writeSferaFile, type JourneyFile } from './sfera-file';
import { children, sameSegmentProfile } from './sfera-xml-lookup';

/** One uploaded SourceFile, as lint read it. */
export interface ReadSourceFile {
  readonly fileName: string;
  readonly size: number;
  readonly result: SourceFileImport;
}

/** The JourneyFiles of the Journey file set in its order, and the Baseline of each by file name. */
export interface JourneyFileSetContent {
  readonly documents: readonly JourneyFile[];
  readonly baselines: ReadonlyMap<string, string>;
}

/** What import recorded about a JourneyFile when an upload added it to the Journey file set. */
export type EnteredRecord = Pick<JourneyFileRow, 'sourceFile' | 'replaced' | 'renamedFrom'>;

/**
 * The record of each uploaded JourneyFile of the Journey file set, by file name. A file that import
 * kept out has no record, and neither has a file the user created.
 */
export type ImportLog = ReadonlyMap<string, EnteredRecord>;

/** What adding an upload to the Journey file set gives. */
export interface UploadResult {
  readonly journeyFileSet: JourneyFileSetContent;
  readonly log: ImportLog;
  /** One row per file of the upload with what it does to the Journey file set. */
  readonly preview: readonly UploadPreviewRow[];
}

/** A JourneyFile of the upload on its way into the Journey file set. */
interface Entering {
  readonly source: ReadSourceFile;
  readonly sourceIndex: number;
  readonly file: JourneyFile;
  readonly size: number;
  readonly identity: string;
}

/**
 * Adds the JourneyFiles of an upload to the Journey file set. Within the upload, a later
 * JourneyFile replaces an earlier one with the same identity. Each remaining JourneyFile replaces
 * the one with its identity in the Journey file set and takes its place, or goes at the end. A
 * JourneyFile whose name another JourneyFile has gets `_<n>` before its extension. Every entering
 * JourneyFile gets its serialized content as its Baseline.
 *
 * `currentTexts` is the text of each JourneyFile as exported now, by file name. A replaced file
 * whose text differs from its Baseline had edits, and its record says so.
 *
 * The call changes neither the given Journey file set nor the given log. The same call therefore
 * gives the UploadPreview of a staged upload and the Journey file set after the user confirms it.
 */
export function addToJourneyFileSet(
  journeyFileSet: JourneyFileSetContent,
  log: ImportLog,
  currentTexts: ReadonlyMap<string, string>,
  uploads: readonly ReadSourceFile[],
): UploadResult {
  const preview: UploadPreviewRow[] = [];
  const entering: Entering[] = [];
  const dropped = new Map<ReadSourceFile, readonly string[]>();
  /** The dropped content of the SourceFile, for the first row of that SourceFile only. */
  const takeDropped = (source: ReadSourceFile): Pick<UploadPreviewRow, 'dropped'> => {
    const names = dropped.get(source);
    dropped.delete(source);
    return names ? { dropped: names } : {};
  };

  uploads.forEach((source, sourceIndex) => {
    const { result } = source;
    const stated = statedVersion(result);
    const skippedRow = (skipReason: UploadPreviewRow['skipReason']): UploadPreviewRow => ({
      sourceIndex,
      sourceFile: source.fileName,
      ...(result.root === undefined ? {} : { root: result.root }),
      size: source.size,
      effect: 'skipped',
      skipReason,
      ...stated,
    });
    if (result.kind === 'skipped') {
      preview.push(skippedRow(result.reason));
      return;
    }
    const files = result.journeyFiles.map(({ fileName, root, content }) =>
      parseJourneyFile(fileName, root, content),
    );
    const parsed = files.filter((file) => file !== undefined);
    if (parsed.length < files.length) {
      preview.push(skippedRow({ kind: 'notWellFormed' }));
      return;
    }
    if (result.dropped.length > 0) {
      dropped.set(source, result.dropped);
    }
    for (const skipped of result.skippedFiles) {
      preview.push({
        sourceIndex,
        sourceFile: source.fileName,
        fileName: skipped.fileName,
        root: skipped.root,
        effect: 'skipped',
        skippedStatus: skipped.status,
        ...stated,
        ...takeDropped(source),
      });
    }
    parsed.forEach((file, index) =>
      entering.push({
        source,
        sourceIndex,
        file,
        size: result.journeyFiles[index].content.length,
        identity: identity(file),
      }),
    );
  });

  const last = new Map(entering.map((candidate, index) => [candidate.identity, index]));
  const remaining = entering.filter((candidate, index) => {
    const winner = entering[last.get(candidate.identity) ?? index];
    if (winner !== candidate) {
      preview.push({
        sourceIndex: candidate.sourceIndex,
        sourceFile: candidate.source.fileName,
        fileName: candidate.file.fileName,
        root: candidate.file.root,
        size: candidate.size,
        effect: 'skipped',
        replacedBy: winner.file.fileName,
        ...statedVersion(candidate.source.result),
        ...takeDropped(candidate.source),
      });
    }
    return winner === candidate;
  });

  const documents = [...journeyFileSet.documents];
  const baselines = new Map(journeyFileSet.baselines);
  const entered = new Map(log);
  for (const { source, sourceIndex, file, size, identity: id } of remaining) {
    const index = documents.findIndex((document) => identity(document) === id);
    const replacedFile = index === -1 ? undefined : documents[index];
    const taken = new Set(
      documents.filter((_, other) => other !== index).map((document) => document.fileName),
    );
    const fileName = uniqueName(file.fileName, taken);
    const placed = fileName === file.fileName ? file : { ...file, fileName };
    if (replacedFile) {
      documents[index] = placed;
      baselines.delete(replacedFile.fileName);
      entered.delete(replacedFile.fileName);
    } else {
      documents.push(placed);
    }
    baselines.set(fileName, writeSferaFile(placed));
    const replaced = replacedFile && {
      fileName: replacedFile.fileName,
      edited:
        currentTexts.get(replacedFile.fileName) !==
        journeyFileSet.baselines.get(replacedFile.fileName),
    };
    const record: EnteredRecord = {
      sourceFile: source.fileName,
      ...(replaced && { replaced }),
      ...(fileName !== file.fileName && { renamedFrom: file.fileName }),
    };
    entered.set(fileName, record);
    preview.push({
      sourceIndex,
      sourceFile: source.fileName,
      fileName,
      root: file.root,
      size,
      effect: replaced ? (replaced.edited ? 'lost' : 'replace') : 'new',
      ...(record.replaced && { replaced: record.replaced }),
      ...(record.renamedFrom !== undefined && { renamedFrom: record.renamedFrom }),
      ...statedVersion(source.result),
      ...takeDropped(source),
    });
  }

  return { journeyFileSet: { documents, baselines }, log: entered, preview };
}

/**
 * The rows of the FileExplorer: each JourneyFile of the Journey file set in its order, with
 * the SourceFile it came from and what lint reports on it now.
 */
export function journeyFileRows(
  documents: readonly JourneyFile[],
  log: ImportLog,
  problems: ReadonlyMap<string, readonly ReviewProblem[]> | undefined,
): readonly JourneyFileRow[] {
  return documents.map(({ fileName, root }): JourneyFileRow => {
    const found = problems?.get(fileName);
    return {
      fileName,
      root,
      ...log.get(fileName),
      ...(found ? { diagnostics: counts(found) } : {}),
    };
  });
}

/**
 * The SegmentProfileReferences of the JourneyProfile that no SegmentProfile of the Journey file set
 * matches, in the order of the JourneyProfile.
 */
export function missingSegmentProfiles(
  documents: readonly JourneyFile[],
): readonly SegmentProfileIdentification[] {
  const { journeyProfile, segmentProfiles } = sortJourneyFiles(documents);
  return children(journeyProfile?.xml.documentElement, 'SegmentProfileReference')
    .filter(
      (reference) =>
        !segmentProfiles.some(({ xml }) => sameSegmentProfile(reference, xml.documentElement)),
    )
    .map(segmentProfileIdentification);
}

/** The `SP_ID` and the versions of a SegmentProfile or of a SegmentProfileReference. */
export function segmentProfileIdentification(element: Element): SegmentProfileIdentification {
  const versionMinor = element.getAttribute('SP_VersionMinor');
  return {
    spId: element.getAttribute('SP_ID') ?? '',
    versionMajor: element.getAttribute('SP_VersionMajor') ?? '',
    ...(versionMinor === null ? {} : { versionMinor }),
  };
}

/** The SFERA version a message states. A message can state an empty version, which says nothing. */
function statedVersion({ sferaVersion }: SourceFileImport): Pick<UploadPreviewRow, 'sferaVersion'> {
  return sferaVersion ? { sferaVersion } : {};
}

/**
 * What identifies a JourneyFile in the Journey file set. A rename keeps the name it was uploaded
 * under.
 */
function identity({ root, uploadedName, xml }: JourneyFile): string {
  return journeyFileIdentity(root, uploadedName, (name) => xml.documentElement.getAttribute(name));
}

/** The name, or the name with `_<n>` before its extension, that no other JourneyFile has. */
export function uniqueName(fileName: string, taken: ReadonlySet<string>): string {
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
