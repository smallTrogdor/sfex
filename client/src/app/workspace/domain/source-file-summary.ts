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
 * Whether a Journey file of the Source file is in the Journey. A skipped one is a Skipped source
 * file. One out of the Journey yielded Journey files, but none of them entered: a later file of
 * the same upload replaced them, or their status kept them out.
 */
export type SourceFileStatus = 'inJourney' | 'outOfJourney' | 'skipped';

/** Why a Skipped source file yields no Journey file. */
export type SkipReason =
  | { readonly kind: 'notWellFormed' }
  | { readonly kind: 'unsupportedRoot'; readonly root: string }
  | { readonly kind: 'noJourneyFiles' }
  | { readonly kind: 'errorReply'; readonly code?: string };

/** A Journey file that entered the Journey. */
export interface EnteredJourneyFile {
  readonly fileName: string;
  readonly root: JourneyFileRoot;
  /** The Journey file with the same identity that it replaced in the Journey. */
  readonly replaced?: {
    readonly fileName: string;
    /** Whether the replaced file differed from its Baseline, so its edits are lost. */
    readonly edited: boolean;
  };
  /** The name lint gave it, when another Journey file already had that name. */
  readonly renamedFrom?: string;
}

/** A Journey file that a later Journey file of the same upload replaced before it entered. */
export interface SupersededJourneyFile {
  readonly fileName: string;
  readonly root: JourneyFileRoot;
  /** The name of the later Journey file. */
  readonly by: string;
}

/** A Journey file that import keeps out of the Journey because of its status. */
export interface SkippedJourneyFile {
  readonly fileName: string;
  readonly root: JourneyFileRoot;
  /** The value of `JP_Status` or `SP_Status`. */
  readonly status: string;
}

/** How many errors and warnings lint reports on Journey files. */
export interface DiagnosticCounts {
  readonly errors: number;
  readonly warnings: number;
}

/** One Source file and what import made of it, as one row of the Import summary. */
export interface SourceFileSummary {
  readonly fileName: string;
  readonly size: number;
  /** The root element, when the file is well-formed. */
  readonly root?: string;
  /** The SFERA version that the file states. Only a message states one. */
  readonly sferaVersion?: string;
  readonly status: SourceFileStatus;
  /** Why a Skipped source file yields nothing. */
  readonly skipReason?: SkipReason;
  /** The Journey files that entered the Journey, in document order. */
  readonly entered: readonly EnteredJourneyFile[];
  readonly superseded: readonly SupersededJourneyFile[];
  readonly skippedJourneyFiles: readonly SkippedJourneyFile[];
  /** The names of the elements of a reply that import dropped. */
  readonly dropped: readonly string[];
  /** Position of the SegmentProfileReference of a SegmentProfile in the JourneyProfile. */
  readonly segmentIndex?: number;
  /**
   * What lint reports on the Journey files that entered, summed, once lint has run. Only a row
   * with a Journey file in the Journey has it.
   */
  readonly diagnostics?: DiagnosticCounts;
}

/** Whether the file states a SFERA version whose major number differs from the one Sfera Explorer follows. */
export function hasIncompatibleSferaVersion({ sferaVersion }: SourceFileSummary): boolean {
  return sferaVersion !== undefined && !isCompatibleSferaVersion(sferaVersion);
}

/**
 * A Skipped source file, a file with an incompatible SFERA version, a file with a Skipped Journey
 * file and a file with an error or warning from lint need the user's attention. A replacement
 * alone does not.
 */
export function needsAttention(file: SourceFileSummary): boolean {
  const diagnostics = file.diagnostics ?? { errors: 0, warnings: 0 };
  return (
    file.status === 'skipped' ||
    hasIncompatibleSferaVersion(file) ||
    file.skippedJourneyFiles.length > 0 ||
    diagnostics.errors + diagnostics.warnings > 0
  );
}

/** Whether the Source file is a message, which is a well-formed file whose root is no Journey file root. */
export function isMessage({ root }: SourceFileSummary): boolean {
  return root !== undefined && !(JOURNEY_FILE_ROOTS as readonly string[]).includes(root);
}

/** Whether the Source file has the type, or yields a Journey file of the type. */
export function hasJourneyFileType(file: SourceFileSummary, type: JourneyFileRoot): boolean {
  return (
    file.root === type ||
    [...file.entered, ...file.superseded, ...file.skippedJourneyFiles].some(
      (journeyFile) => journeyFile.root === type,
    )
  );
}
