/**
 * One SegmentProfileReference of the JourneyProfile, as the Segment view shows it. The Segment
 * boundary is where its SegmentProfile begins.
 */
export interface SegmentBoundary {
  /** Position of the SegmentProfileReference in the JourneyProfile. */
  readonly segmentIndex: number;
  readonly segmentProfileId: string;
  /** The `SP_Name` of the SegmentProfile. */
  readonly name?: string;
  /** The `SP_Length` of the SegmentProfile as the file states it, in metres. */
  readonly length?: string;
  /** False when no SegmentProfile of the Journey matches the reference. */
  readonly uploaded: boolean;
}
