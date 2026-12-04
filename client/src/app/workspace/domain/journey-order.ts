import type { JourneyPosition } from './journey-points';

/**
 * Orders JourneyPoints by segment index, then location, then document order. The three values are
 * compared in turn and never merged into one number: das_client's
 * `segmentIndex * 100000 + location` breaks for SegmentProfiles longer than 100 km.
 */
export function compareJourneyOrder(a: JourneyPosition, b: JourneyPosition): number {
  return (
    a.segmentIndex - b.segmentIndex || a.location - b.location || a.documentOrder - b.documentOrder
  );
}
