import { redistribute, type MoveRefusal } from '../domain';
import {
  AFTER_SIGNALS,
  AFTER_SP_AREAS,
  AFTER_SP_POINTS,
  AFTER_TAF_TAP_LOCATIONS,
  AFTER_TIMING_POINT_CONSTRAINTS,
  AFTER_TIMING_POINTS,
  applyRedistribution,
  areaLocation,
  constrainedLocationIn,
  ensureChild,
  insertionPoint,
  locationFloor,
  placeInLocationOrder,
  segmentLength,
  signalLocation,
  timingPointLocation,
  writeLength,
  writeLocation,
} from './journey-locations';
import type { IndexedJourneyPoint } from './journey-projection';
import { locationCodes } from './journey-add';
import {
  children,
  constrainedTimingPointId,
  firstChild,
  readLocationCode,
  timingPoints,
  type SegmentNodes,
} from './sfera-xml-lookup';
import { putIn, takeOut } from './xml-edit';

/**
 * Moves a JourneyPoint to position `toIndex` of the Journey view, counted after the move. It
 * joins the SegmentProfile of the card above it, or of the card below it at the top.
 *
 * Inside one SegmentProfile the drag is a replacement: the dragged JourneyPoint takes the location
 * slot it was dropped into and the JourneyPoints between its old and new slot shift one slot, so
 * the set of locations stays. A slot that ties with a neighbour is separated by a Redistribution.
 *
 * Across SegmentProfiles the JourneyPoint takes its elements along, the source runs the removal
 * Redistribution and the target the add Redistribution. The move is refused, and nothing changes,
 * when the target already has the TP_ID, the location code or the physical signal id.
 */
export function moveJourneyPoint(
  entry: IndexedJourneyPoint,
  entries: readonly IndexedJourneyPoint[],
  toIndex: number,
): MoveRefusal | undefined {
  const others = entries.filter((other) => other !== entry);
  const target = others[toIndex - 1]?.segment ?? others[toIndex]?.segment;
  if (!target) {
    return undefined;
  }
  const targetOthers = others.filter((other) => other.segment === target);
  const index = targetOthers.filter((other) => others.indexOf(other) < toIndex).length;
  if (target === entry.segment) {
    dragWithin(entry, entries, targetOthers, index);
    return undefined;
  }
  return moveAcross(entry, entries, target, targetOthers, index);
}

function dragWithin(
  entry: IndexedJourneyPoint,
  entries: readonly IndexedJourneyPoint[],
  others: readonly IndexedJourneyPoint[],
  index: number,
): void {
  const { segment } = entry;
  const slots = entries
    .filter((candidate) => candidate.segment === segment)
    .map((candidate) => candidate.point.location);
  const order = [...others];
  order.splice(index, 0, entry);
  let locations: readonly number[] = slots;
  let length: number | undefined;
  if (slots[index] === slots[index - 1] || slots[index] === slots[index + 1]) {
    const separated = redistribute(
      slots.filter((_, slot) => slot !== index),
      segmentLength(segment.segmentProfile),
      locationFloor(segment, elementsOf(entry)),
      { kind: 'add', index },
    );
    locations = separated.locations;
    length = separated.length;
  }
  const moved = order.filter((candidate, slot) => locations[slot] !== candidate.point.location);
  moved.forEach((candidate) => writeLocation(candidate, locations[order.indexOf(candidate)]));
  moved.forEach(placeInLocationOrder);
  if (length !== undefined) {
    writeLength(segment.segmentProfile, length);
  }
}

function moveAcross(
  entry: IndexedJourneyPoint,
  entries: readonly IndexedJourneyPoint[],
  target: SegmentNodes,
  targetOthers: readonly IndexedJourneyPoint[],
  index: number,
): MoveRefusal | undefined {
  const refusal = refuseMove(entry, target);
  if (refusal) {
    return refusal;
  }
  const source = entry.segment;
  const sourceEntries = entries.filter((candidate) => candidate.segment === source);
  const taken = elementsOf(entry).map((element) => takeOut(element));
  applyRedistribution(
    source,
    sourceEntries.filter((candidate) => candidate !== entry),
    redistribute(
      sourceEntries.map((candidate) => candidate.point.location),
      segmentLength(source.segmentProfile),
      locationFloor(source),
      { kind: 'remove', index: sourceEntries.indexOf(entry) },
    ),
  );

  const added = redistribute(
    targetOthers.map((candidate) => candidate.point.location),
    segmentLength(target.segmentProfile),
    locationFloor(target),
    { kind: 'add', index },
  );
  applyRedistribution(target, targetOthers, added, index);
  const location = added.locations[index];
  writeLocation(entry, location);
  const points = ensureChild(target.segmentProfile, 'SP_Points', AFTER_SP_POINTS);
  if ('signal' in entry) {
    putIn(
      points,
      taken[0],
      insertionPoint(points, 'Signal', signalLocation, location, AFTER_SIGNALS),
    );
    return undefined;
  }
  const [timingPoint, constraint, tafTapLocation] = taken;
  putIn(
    points,
    timingPoint,
    insertionPoint(points, 'TimingPoint', timingPointLocation, location, AFTER_TIMING_POINTS),
  );
  if (tafTapLocation) {
    const areas = ensureChild(target.segmentProfile, 'SP_Areas', AFTER_SP_AREAS);
    putIn(
      areas,
      tafTapLocation,
      insertionPoint(areas, 'TAF_TAP_Location', areaLocation, location, AFTER_TAF_TAP_LOCATIONS),
    );
  }
  putIn(
    target.reference,
    constraint,
    insertionPoint(
      target.reference,
      'TimingPointConstraints',
      constrainedLocationIn(target.segmentProfile),
      location,
      AFTER_TIMING_POINT_CONSTRAINTS,
    ),
  );
  return undefined;
}

/** Why the target cannot take the JourneyPoint. Checks before anything changes. */
function refuseMove(entry: IndexedJourneyPoint, target: SegmentNodes): MoveRefusal | undefined {
  const segmentProfileId = target.segmentProfile.getAttribute('SP_ID') ?? '';
  if ('signal' in entry) {
    const id =
      firstChild(entry.signal, 'Signal_ID')?.getAttribute('signal_ID_Physical') ?? undefined;
    const inUse =
      id !== undefined &&
      target.signals.some(
        (signal) => firstChild(signal, 'Signal_ID')?.getAttribute('signal_ID_Physical') === id,
      );
    return inUse ? { reason: 'signalIdInUse', segmentProfileId, value: id } : undefined;
  }
  const timingPointId = entry.nodes.timingPoint.getAttribute('TP_ID') ?? '';
  const idInUse =
    timingPoints(target.segmentProfile).some(
      (timingPoint) => timingPoint.getAttribute('TP_ID') === timingPointId,
    ) ||
    children(target.reference, 'TimingPointConstraints').some(
      (constraint) => constrainedTimingPointId(constraint) === timingPointId,
    );
  if (idInUse) {
    return { reason: 'timingPointIdInUse', segmentProfileId, value: timingPointId };
  }
  const code = readLocationCode(firstChild(entry.nodes.timingPoint, 'TAF_TAP_LocationReference'));
  const codeInUse =
    !!code.countryCode &&
    locationCodes(target.segmentProfile).some(
      (used) =>
        used.countryCode === code.countryCode &&
        used.primaryLocationCode === code.primaryLocationCode,
    );
  return codeInUse
    ? {
        reason: 'locationCodeInUse',
        segmentProfileId,
        value: `${code.countryCode} ${code.primaryLocationCode}`,
      }
    : undefined;
}

/** The elements that belong to the JourneyPoint, the TimingPoint and constraint first. */
function elementsOf(entry: IndexedJourneyPoint): Element[] {
  if ('signal' in entry) {
    return [entry.signal];
  }
  const { timingPoint, constraint, tafTapLocation } = entry.nodes;
  return tafTapLocation ? [timingPoint, constraint, tafTapLocation] : [timingPoint, constraint];
}
