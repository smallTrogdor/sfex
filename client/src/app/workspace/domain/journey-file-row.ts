import type { JourneyFileRoot } from './journey-file-root';

/** How many errors and warnings lint reports on a JourneyFile. */
export interface DiagnosticCounts {
  readonly errors: number;
  readonly warnings: number;
}

/** The JourneyFile that an uploaded JourneyFile with the same identity replaced. */
export interface ReplacedJourneyFile {
  readonly fileName: string;
  /** Whether the replaced file differed from its Baseline, so its edits are lost. */
  readonly edited: boolean;
}

/** One JourneyFile of the Journey file set, as the FileExplorer lists it. */
export interface JourneyFileRow {
  readonly fileName: string;
  readonly root: JourneyFileRoot;
  /** The name of the SourceFile the JourneyFile came from. A file the user created has none. */
  readonly sourceFile?: string;
  /** The JourneyFile that this one replaced when it entered the Journey file set. */
  readonly replaced?: ReplacedJourneyFile;
  /** The name lint gave the file, when another JourneyFile already had that name. */
  readonly renamedFrom?: string;
  /** What lint reports on the JourneyFile now. Absent after a failed lint run. */
  readonly diagnostics?: DiagnosticCounts;
}

/** Whether lint reports an error or a warning on the JourneyFile. */
export function hasProblems({ diagnostics }: Pick<JourneyFileRow, 'diagnostics'>): boolean {
  return diagnostics !== undefined && diagnostics.errors + diagnostics.warnings > 0;
}

/**
 * Whether the name of the JourneyFile or of its SourceFile contains the query, whatever the
 * case. A blank query matches every file.
 */
export function matchesFileSearch(
  { fileName, sourceFile }: Pick<JourneyFileRow, 'fileName' | 'sourceFile'>,
  query: string,
): boolean {
  const text = query.trim().toLowerCase();
  return [fileName, sourceFile ?? ''].some((name) => name.toLowerCase().includes(text));
}
