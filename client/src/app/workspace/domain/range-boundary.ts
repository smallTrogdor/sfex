/**
 * One SegmentProfileReference of the JourneyProfile, as the SegmentView shows it. The
 * RangeBoundary is where its SegmentProfile begins.
 */
export interface RangeBoundary {
  /** Position of the SegmentProfileReference in the JourneyProfile. */
  readonly segmentIndex: number;
  readonly segmentProfileId: string;
  /** The `SP_Name` of the SegmentProfile. */
  readonly name?: string;
  /** The `SP_Length` of the SegmentProfile as the file states it, in metres. */
  readonly length?: string;
  /** False for an UnresolvedReference, which no SegmentProfile of the Journey file set matches. */
  readonly resolved: boolean;
}
