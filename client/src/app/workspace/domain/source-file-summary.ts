import { isCompatibleSferaVersion } from './sfera-version';

/** The roots of the files that make up a Journey, in the order the import summary lists them. */
export const PROFILE_ROOTS = ['JourneyProfile', 'SegmentProfile', 'TrainCharacteristics'] as const;

export type ProfileRoot = (typeof PROFILE_ROOTS)[number];

export function isProfileRoot(root: string): root is ProfileRoot {
  return (PROFILE_ROOTS as readonly string[]).includes(root);
}

/**
 * Whether the Journey file of a Source file is in the Journey. A skipped one is a Skipped source
 * file, and a replaced one gave way to a later file of the same upload.
 */
export type SourceFileStatus = 'inJourney' | 'replaced' | 'skipped';

/** Why a Skipped source file yields no Journey file. */
export type SkipReason =
  { readonly kind: 'notWellFormed' } | { readonly kind: 'unsupportedRoot'; readonly root: string };

export type SourceFileReason = SkipReason | { readonly kind: 'replaced'; readonly by: string };

/** How many errors and warnings lint reports on a Journey file. */
export interface DiagnosticCounts {
  readonly errors: number;
  readonly warnings: number;
}

/**
 * One Source file and what import made of it, as one row of the Import summary. A later
 * JourneyProfile replaces an earlier one, and every other Journey file enters the Journey.
 */
export interface SourceFileSummary {
  readonly fileName: string;
  readonly size: number;
  /** The root element, when the file is well-formed. */
  readonly root?: string;
  /** The SFERA version that the file states. Only a message states one. */
  readonly sferaVersion?: string;
  readonly status: SourceFileStatus;
  readonly reason?: SourceFileReason;
  /** Position of the SegmentProfileReference of a SegmentProfile in the JourneyProfile. */
  readonly segmentIndex?: number;
  /** What lint reports on the Journey file, once lint has run. Only a file in the Journey has it. */
  readonly diagnostics?: DiagnosticCounts;
}

/** Whether the file states a SFERA version whose major number differs from the one Sfera Explorer follows. */
export function hasIncompatibleSferaVersion({ sferaVersion }: SourceFileSummary): boolean {
  return sferaVersion !== undefined && !isCompatibleSferaVersion(sferaVersion);
}

/**
 * A Skipped source file, a file with an incompatible SFERA version and a file with an error or
 * warning from lint need the user's attention.
 */
export function needsAttention(file: SourceFileSummary): boolean {
  const diagnostics = file.diagnostics ?? { errors: 0, warnings: 0 };
  return (
    file.status === 'skipped' ||
    hasIncompatibleSferaVersion(file) ||
    diagnostics.errors + diagnostics.warnings > 0
  );
}
