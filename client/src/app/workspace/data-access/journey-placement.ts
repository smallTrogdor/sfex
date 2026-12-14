import { redistribute, type Redistribution } from '../domain';
import {
  attachReferences,
  detachReferences,
  pointElement,
  type ReferencePlacement,
} from './journey-kilometres';
import {
  locationFloor,
  placeInLocationOrder,
  segmentLength,
  writeLength,
  writeLocation,
} from './journey-locations';
import type { IndexedJourneyPoint } from './journey-projection';
import type { SegmentNodes } from './sfera-xml-lookup';

/**
 * Gives the JourneyPoints of one SegmentProfile the locations, in the same order. Writes only a
 * location that differs, then moves the changed elements into location order among their
 * siblings. The reference points of the moved JourneyPoints move along, together with those of
 * `alongside`, JourneyPoints that join the SegmentProfile in the same edit.
 */
export function writeLocations(
  segment: SegmentNodes,
  entries: readonly IndexedJourneyPoint[],
  locations: readonly number[],
  alongside: readonly ReferencePlacement[] = [],
): void {
  const moved = entries.filter((entry, index) => locations[index] !== entry.point.location);
  const detached = detachReferences(segment, moved.map(pointElement));
  moved.forEach((entry) => writeLocation(entry, locations[entries.indexOf(entry)]));
  moved.forEach(placeInLocationOrder);
  attachReferences(segment.segmentProfile, [
    ...moved.map((entry) => ({
      detached: detached.get(pointElement(entry)),
      location: locations[entries.indexOf(entry)],
    })),
    ...alongside,
  ]);
}

/**
 * Applies the Redistribution to the JourneyPoints of one SegmentProfile, given in Journey order
 * without a JourneyPoint that is being added at `added`. Writes every location that changed and
 * the SP_Length.
 */
export function applyRedistribution(
  segment: SegmentNodes,
  entries: readonly IndexedJourneyPoint[],
  { locations, length }: Redistribution,
  added?: number,
  alongside: readonly ReferencePlacement[] = [],
): void {
  writeLocations(
    segment,
    entries,
    locations.filter((_, index) => index !== added),
    alongside,
  );
  writeLength(segment.segmentProfile, length);
}

/**
 * Runs the removal Redistribution of the SegmentProfile once the JourneyPoint's elements have
 * left it: no other JourneyPoint moves, and SP_Length follows the last one.
 */
export function redistributeAfterRemoval(
  entry: IndexedJourneyPoint,
  entries: readonly IndexedJourneyPoint[],
): void {
  const { segment } = entry;
  const segmentEntries = entries.filter((candidate) => candidate.segment === segment);
  applyRedistribution(
    segment,
    segmentEntries.filter((candidate) => candidate !== entry),
    redistribute(
      segmentEntries.map((candidate) => candidate.point.location),
      segmentLength(segment.segmentProfile),
      locationFloor(segment),
      { kind: 'remove', index: segmentEntries.indexOf(entry) },
    ),
  );
}
