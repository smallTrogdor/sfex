import type { JourneyPosition } from './journey-points';

/** The SegmentProfileReference, by segment index, and the location a JourneyPoint lands at. */
export type DropTarget = Pick<JourneyPosition, 'segmentIndex' | 'location'>;

/**
 * Chooses where a JourneyPoint dropped between two others of the Journey view lands. It joins the
 * SegmentProfile of the JourneyPoint above. In a Journey without JourneyPoints it takes the
 * middle of the first SegmentProfile.
 */
export function placeDrop(
  above: DropTarget | undefined,
  below: DropTarget | undefined,
  segmentLengths: ReadonlyMap<number, number>,
): DropTarget | undefined {
  if (above) {
    const end =
      below?.segmentIndex === above.segmentIndex
        ? below.location
        : (segmentLengths.get(above.segmentIndex) ?? above.location);
    return { segmentIndex: above.segmentIndex, location: between(above.location, end) };
  }
  if (below) {
    return { segmentIndex: below.segmentIndex, location: between(0, below.location) };
  }
  const first = Math.min(...segmentLengths.keys());
  const length = segmentLengths.get(first);
  return length === undefined ? undefined : { segmentIndex: first, location: between(0, length) };
}

/**
 * The midpoint, rounded to a whole metre when one lies strictly between start and end. Otherwise
 * the exact midpoint, so that a drop never ties with a neighbour.
 */
function between(start: number, end: number): number {
  const midpoint = (start + end) / 2;
  const rounded = Math.round(midpoint);
  return rounded > start && rounded < end ? rounded : midpoint;
}
