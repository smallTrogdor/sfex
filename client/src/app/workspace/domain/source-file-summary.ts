import { isCompatibleSferaVersion } from './sfera-version';

/** The roots of the files that make up a Journey, in the order the import summary lists them. */
export const PROFILE_ROOTS = ['JourneyProfile', 'SegmentProfile', 'TrainCharacteristics'] as const;

export type ProfileRoot = (typeof PROFILE_ROOTS)[number];

export function isProfileRoot(root: string): root is ProfileRoot {
  return (PROFILE_ROOTS as readonly string[]).includes(root);
}

/** Whether the Journey uses an uploaded file. See Skipped file and Unused file in the glossary. */
export type SourceFileStatus = 'used' | 'unused' | 'skipped';

/** Why the editor cannot read a Skipped file. */
export type SkipReason =
  { readonly kind: 'notWellFormed' } | { readonly kind: 'unsupportedRoot'; readonly root: string };

export type SourceFileReason =
  | SkipReason
  | { readonly kind: 'secondJourneyProfile' }
  | { readonly kind: 'secondTrainCharacteristics' }
  | { readonly kind: 'unreferencedSegmentProfile' };

/**
 * One uploaded file and what the Journey does with it. The Journey uses the first JourneyProfile,
 * the first TrainCharacteristics and every SegmentProfile that the JourneyProfile references.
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
  /** Position of the SegmentProfileReference of a used SegmentProfile in the JourneyProfile. */
  readonly segmentIndex?: number;
}

/** Whether the file states a SFERA version whose major number differs from the one Sfera Explorer follows. */
export function hasIncompatibleSferaVersion({ sferaVersion }: SourceFileSummary): boolean {
  return sferaVersion !== undefined && !isCompatibleSferaVersion(sferaVersion);
}

/** Skipped and Unused files, and files with an incompatible SFERA version, need the user's attention. */
export function needsAttention(file: SourceFileSummary): boolean {
  return file.status !== 'used' || hasIncompatibleSferaVersion(file);
}
