import { isCompatibleSferaVersion } from './sfera-version';

/** The roots of the Profiles, in the order the Import summary lists them. */
export const PROFILE_ROOTS = ['JourneyProfile', 'SegmentProfile', 'TrainCharacteristics'] as const;

export type ProfileRoot = (typeof PROFILE_ROOTS)[number];

export function isProfileRoot(root: string): root is ProfileRoot {
  return (PROFILE_ROOTS as readonly string[]).includes(root);
}

/** The roots of the Journey files: the Profiles, then the auxiliary files. */
export const JOURNEY_FILE_ROOTS = [
  ...PROFILE_ROOTS,
  'RelatedTrainInformation',
  'G2B_EventPayload',
] as const;

export type JourneyFileRoot = (typeof JOURNEY_FILE_ROOTS)[number];

/**
 * Where the file of a row is. A skipped row is a Skipped source file. A row out of the Journey is
 * a Journey file that import kept out: its status skipped it, or a later Journey file of the same
 * upload replaced it.
 */
export type ImportRowStatus = 'inJourney' | 'outOfJourney' | 'skipped';

/** Why a Skipped source file yields no Journey file. */
export type SkipReason =
  | { readonly kind: 'notWellFormed' }
  | { readonly kind: 'unsupportedRoot'; readonly root: string }
  | { readonly kind: 'noJourneyFiles' }
  | { readonly kind: 'errorReply'; readonly code?: string };

/** How many errors and warnings lint reports on a Journey file. */
export interface DiagnosticCounts {
  readonly errors: number;
  readonly warnings: number;
}

/**
 * One row of the Import summary: a Journey file of the Journey, a Journey file that import kept
 * out, or a Skipped source file. The rows cover every upload since the Journey was last cleared.
 */
export interface ImportRow {
  /** The name of the Journey file. A Skipped source file has none. */
  readonly fileName?: string;
  /** The root of the Journey file, or of a Skipped source file when it is well-formed. */
  readonly root?: string;
  /** The name of the Source file the row comes from. */
  readonly sourceFile: string;
  /** The bytes of the Journey file as it entered, or of a Skipped source file. */
  readonly size?: number;
  readonly status: ImportRowStatus;
  /** The SFERA version that the Source file states. Only a message states one. */
  readonly sferaVersion?: string;
  /** Why a Skipped source file yields nothing. */
  readonly skipReason?: SkipReason;
  /** The `JP_Status` or `SP_Status` that kept a Skipped Journey file out of the Journey. */
  readonly skippedStatus?: string;
  /** The later Journey file of the same upload that replaced this one before it entered. */
  readonly replacedBy?: string;
  /** The Journey file with the same identity that this one replaced in the Journey. */
  readonly replaced?: {
    readonly fileName: string;
    /** Whether the replaced file differed from its Baseline, so its edits are lost. */
    readonly edited: boolean;
  };
  /** The name lint gave the file, when another Journey file already had that name. */
  readonly renamedFrom?: string;
  /** The names of the elements that import dropped from the reply. Only its first row has them. */
  readonly dropped?: readonly string[];
  /** Position of the SegmentProfileReference of a SegmentProfile in the JourneyProfile. */
  readonly segmentIndex?: number;
  /** What lint reports on the Journey file now. Only a row in the Journey has it. */
  readonly diagnostics?: DiagnosticCounts;
}

/** Whether the row states a SFERA version whose major number differs from the one Sfera Explorer follows. */
export function hasIncompatibleSferaVersion({ sferaVersion }: ImportRow): boolean {
  return sferaVersion !== undefined && !isCompatibleSferaVersion(sferaVersion);
}

/**
 * A Skipped source file, a Skipped Journey file, a row with an incompatible SFERA version and a
 * Journey file with an error or warning from lint need the user's attention. A replacement alone
 * does not.
 */
export function needsAttention(row: ImportRow): boolean {
  const diagnostics = row.diagnostics ?? { errors: 0, warnings: 0 };
  return (
    row.status === 'skipped' ||
    row.skippedStatus !== undefined ||
    hasIncompatibleSferaVersion(row) ||
    diagnostics.errors + diagnostics.warnings > 0
  );
}
