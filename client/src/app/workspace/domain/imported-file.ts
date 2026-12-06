/** Whether the Journey uses an uploaded file. See Skipped file and Unused file in the glossary. */
export type ImportedFileStatus = 'used' | 'unused' | 'skipped';

export type ImportedFileReason =
  | { readonly kind: 'notWellFormed' }
  | { readonly kind: 'unsupportedRoot'; readonly root: string }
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
  /** Position of a SegmentProfile in the JourneyProfile, for sorting. */
  readonly order?: number;
}
