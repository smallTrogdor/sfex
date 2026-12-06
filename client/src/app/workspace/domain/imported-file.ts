/** The roots of the files that make up a Journey, in the order the import summary lists them. */
export const PROFILE_ROOTS = ['JourneyProfile', 'SegmentProfile', 'TrainCharacteristics'] as const;

export type ProfileRoot = (typeof PROFILE_ROOTS)[number];

export function isProfileRoot(root: string): root is ProfileRoot {
  return (PROFILE_ROOTS as readonly string[]).includes(root);
}

/** Whether the Journey uses an uploaded file. See Skipped file and Unused file in the glossary. */
export type ImportedFileStatus = 'used' | 'unused' | 'skipped';

/** Why the editor cannot read a Skipped file. */
export type SkipReason =
  { readonly kind: 'notWellFormed' } | { readonly kind: 'unsupportedRoot'; readonly root: string };

export type ImportedFileReason =
  | SkipReason
  | { readonly kind: 'secondJourneyProfile' }
  | { readonly kind: 'secondTrainCharacteristics' }
  | { readonly kind: 'unreferencedSegmentProfile' };

/**
 * One uploaded file and what the Journey does with it. The Journey uses the first JourneyProfile,
 * the first TrainCharacteristics and every SegmentProfile that the JourneyProfile references.
 */
export interface ImportedFile {
  readonly fileName: string;
  readonly size: number;
  /** The root element, when the file is well-formed. */
  readonly root?: string;
  readonly status: ImportedFileStatus;
  readonly reason?: ImportedFileReason;
  /** Position of the SegmentProfileReference of a used SegmentProfile in the JourneyProfile. */
  readonly segmentIndex?: number;
}

/** Skipped and Unused files need the user's attention. */
export function needsAttention(file: ImportedFile): boolean {
  return file.status !== 'used';
}
