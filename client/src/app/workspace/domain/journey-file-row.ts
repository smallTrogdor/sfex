import type { JourneyFileRoot } from './journey-file-root';

/** How many errors and warnings lint reports on a Journey file. */
export interface DiagnosticCounts {
  readonly errors: number;
  readonly warnings: number;
}

/** The Journey file that an uploaded Journey file with the same identity replaced. */
export interface ReplacedJourneyFile {
  readonly fileName: string;
  /** Whether the replaced file differed from its Baseline, so its edits are lost. */
  readonly edited: boolean;
}

/** One Journey file of the Journey, as the File explorer lists it. */
export interface JourneyFileRow {
  readonly fileName: string;
  readonly root: JourneyFileRoot;
  /** The name of the Source file the Journey file came from. A file the user created has none. */
  readonly sourceFile?: string;
  /** The Journey file that this one replaced when it entered the Journey. */
  readonly replaced?: ReplacedJourneyFile;
  /** The name lint gave the file, when another Journey file already had that name. */
  readonly renamedFrom?: string;
  /** What lint reports on the Journey file now. Absent after a failed lint run. */
  readonly diagnostics?: DiagnosticCounts;
}

/** Whether lint reports an error or a warning on the Journey file. */
export function hasProblems({ diagnostics }: Pick<JourneyFileRow, 'diagnostics'>): boolean {
  return diagnostics !== undefined && diagnostics.errors + diagnostics.warnings > 0;
}

/**
 * Whether the name of the Journey file or of its Source file contains the query, whatever the
 * case. A blank query matches every file.
 */
export function matchesFileSearch(
  { fileName, sourceFile }: Pick<JourneyFileRow, 'fileName' | 'sourceFile'>,
  query: string,
): boolean {
  const text = query.trim().toLowerCase();
  return [fileName, sourceFile ?? ''].some((name) => name.toLowerCase().includes(text));
}
