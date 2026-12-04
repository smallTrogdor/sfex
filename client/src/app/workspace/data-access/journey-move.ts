import { boundaryMove, boundaryMoveLocations, placeDrop } from '../domain';
import type { JourneyFiles } from './journey-files';
import {
  AFTER_SIGNALS,
  AFTER_SP_AREAS,
  AFTER_SP_POINTS,
  AFTER_TAF_TAP_LOCATIONS,
  AFTER_TIMING_POINT_CONSTRAINTS,
  AFTER_TIMING_POINTS,
  constraintLocation,
  ensureChild,
  firstAfter,
  timingPointLocation,
} from './journey-add';
import { setLocation } from './journey-edits';
import { projectSegmentProfiles, type IndexedJourneyPoint } from './journey-projection';
import {
  children,
  constrainedTimingPointId,
  firstChild,
  lookUpJourney,
  segmentLengths,
  type SegmentNodes,
} from './sfera-xml-lookup';
import { moveElement } from './xml-edit';

/** A JourneyPoint and the location it gets in the target SegmentProfile. */
export interface JourneyPointMove {
  readonly entry: IndexedJourneyPoint;
  readonly location: number;
}

/**
 * Moves a JourneyPoint to a new position in the Journey view. It gets the midpoint location of
 * its new neighbours, which replaces any location the user typed, in the SegmentProfile that the
 * drop rule names.
 */
export function moveJourneyPoint(
  entry: IndexedJourneyPoint,
  entries: readonly IndexedJourneyPoint[],
  toIndex: number,
  files: JourneyFiles,
): void {
  const others = entries.filter((other) => other !== entry);
  const target = placeDrop(
    others[toIndex - 1]?.point,
    others[toIndex]?.point,
    segmentLengths(entries.map(({ segment }) => segment)),
  );
  const segment = lookUpJourney(files).find(
    (candidate) => candidate.segmentIndex === target?.segmentIndex,
  );
  if (target && segment) {
    moveJourneyPoints([{ entry, location: target.location }], segment);
  }
}

/**
 * Drags the Segment boundary above SegmentProfileReference `segmentIndex`, which separates it from
 * the one above, past up to `cards` JourneyPoints. A negative count moves the last JourneyPoints
 * of the SegmentProfile above to this one, a positive count the first JourneyPoints of this one
 * to the SegmentProfile above. They keep their order and spread evenly over the free range of
 * their new SegmentProfile. Returns how many JourneyPoints moved. Which JourneyPoints move is the
 * domain rule `boundaryMove`.
 */
export function moveSegmentBoundary(
  entries: readonly IndexedJourneyPoint[],
  files: JourneyFiles,
  segmentIndex: number,
  cards: number,
): number {
  const move = boundaryMove(
    projectSegmentProfiles(files),
    entries.map(({ point }) => point),
    segmentIndex,
    cards,
  );
  const target = lookUpJourney(files).find(
    (segment) => segment.segmentIndex === move?.target.segmentIndex,
  );
  if (!move || !target) {
    return 0;
  }
  const locations = boundaryMoveLocations(move);
  moveJourneyPoints(
    move.moving.map((point, index) => ({
      entry: entries.find((candidate) => candidate.point === point)!,
      location: locations[index],
    })),
    target,
  );
  return move.moving.length;
}

/**
 * Moves the JourneyPoints into the SegmentProfile of `segment`, each to its own location. A
 * Service Point takes its TimingPoint, its TimingPointConstraints and its TAF_TAP_Location along,
 * and a Signal its `Signal` element. Each lands at the XSD position among its siblings, in
 * location order. A JourneyPoint that is in the SegmentProfile already only gets its location.
 *
 * A TAF_TAP_Location from the SegmentProfile of the TimingPoint keeps its offset to it. One from
 * another SegmentProfile becomes a point at the new location.
 */
export function moveJourneyPoints(moves: readonly JourneyPointMove[], segment: SegmentNodes): void {
  for (const { entry, location } of moves) {
    if ('signal' in entry) {
      moveSignal(entry, location, segment);
    } else {
      moveServicePoint(entry, location, segment);
    }
  }
}

function moveSignal(
  entry: Extract<IndexedJourneyPoint, { signal: unknown }>,
  location: number,
  target: SegmentNodes,
): void {
  const { signal } = entry;
  if (signal.parentElement?.parentElement !== target.segmentProfile) {
    const points = ensureChild(target.segmentProfile, 'SP_Points', AFTER_SP_POINTS);
    moveElement(
      signal,
      points,
      firstAfter(
        points,
        'Signal',
        (other) => Number(firstChild(other, 'Signal_ID')?.getAttribute('location') ?? NaN),
        location,
        AFTER_SIGNALS,
      ),
    );
  }
  setLocation(entry, location);
}

function moveServicePoint(
  entry: Extract<IndexedJourneyPoint, { nodes: unknown }>,
  location: number,
  target: SegmentNodes,
): void {
  const { constraint, timingPoint, tafTapLocation } = entry.nodes;
  if (timingPoint.parentElement?.parentElement === target.segmentProfile) {
    setLocation(entry, location);
    return;
  }
  const keepsOffset = tafTapLocation?.ownerDocument === timingPoint.ownerDocument;
  const distance = location - entry.point.location;
  const timingPointId = timingPoint.getAttribute('TP_ID');
  const sourceConstraints = children(entry.segment.reference, 'TimingPointConstraints').filter(
    (other) => other === constraint || constrainedTimingPointId(other) === timingPointId,
  );

  const points = ensureChild(target.segmentProfile, 'SP_Points', AFTER_SP_POINTS);
  timingPoint.setAttribute('location', String(location));
  moveElement(
    timingPoint,
    points,
    firstAfter(
      points,
      'TimingPoint',
      (other) => (other === timingPoint ? NaN : timingPointLocation(other)),
      location,
      AFTER_TIMING_POINTS,
    ),
  );

  for (const moved of sourceConstraints) {
    moveElement(
      moved,
      target.reference,
      firstAfter(
        target.reference,
        'TimingPointConstraints',
        (other) => (other === moved ? NaN : constraintLocation(other, points)),
        location,
        AFTER_TIMING_POINT_CONSTRAINTS,
      ),
    );
  }

  if (tafTapLocation) {
    const start = Number(tafTapLocation.getAttribute('startLocation') ?? NaN);
    const end = Number(tafTapLocation.getAttribute('endLocation') ?? NaN);
    tafTapLocation.setAttribute('startLocation', String(keepsOffset ? start + distance : location));
    tafTapLocation.setAttribute('endLocation', String(keepsOffset ? end + distance : location));
    const areas = ensureChild(target.segmentProfile, 'SP_Areas', AFTER_SP_AREAS);
    moveElement(
      tafTapLocation,
      areas,
      firstAfter(
        areas,
        'TAF_TAP_Location',
        (other) =>
          other === tafTapLocation ? NaN : Number(other.getAttribute('startLocation') ?? NaN),
        Number(tafTapLocation.getAttribute('startLocation')),
        AFTER_TAF_TAP_LOCATIONS,
      ),
    );
  }
}
