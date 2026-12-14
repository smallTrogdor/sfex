import { redistribute, type Redistribution } from '../domain';
import type { IndexedJourneyPoint } from './journey-projection';
import {
  children,
  constrainedTimingPointId,
  firstChild,
  timingPoints,
  type SegmentNodes,
} from './sfera-xml-lookup';
import { insertChild, moveElement } from './xml-edit';

/** The attributes that put an element at a location within its SegmentProfile. */
const LOCATION_ATTRIBUTES = ['location', 'startLocation', 'endLocation'];

// The children that the XSD sequences put after the container being added.
export const AFTER_SP_POINTS = [
  'SP_Areas',
  'SP_Characteristics',
  'SP_ContextInformation',
  'SP_NextSP',
];
export const AFTER_SP_AREAS = AFTER_SP_POINTS.slice(1);

/**
 * One kind of located element: its name, how to read its location, and the sibling names that
 * the XSD sequence puts after it. The kinds place elements among their siblings in location order.
 */
export interface LocatedKind {
  readonly name: string;
  readonly locationOf: (element: Element) => number;
  readonly later: readonly string[];
}

export const TIMING_POINT: LocatedKind = {
  name: 'TimingPoint',
  locationOf: (timingPoint) => Number(timingPoint.getAttribute('location') ?? NaN),
  later: [
    'Signal',
    'BaliseGroup',
    'VirtualBalise',
    'UnprotectedLevelCrossingStop',
    'NetworkSpecificPoint',
  ],
};

export const SIGNAL: LocatedKind = {
  name: 'Signal',
  locationOf: (signal) => Number(firstChild(signal, 'Signal_ID')?.getAttribute('location') ?? NaN),
  later: TIMING_POINT.later.slice(1),
};

export const TAF_TAP_LOCATION: LocatedKind = {
  name: 'TAF_TAP_Location',
  locationOf: (area) => Number(area.getAttribute('startLocation') ?? NaN),
  later: ['GuardRails', 'BatteryChargingArea', 'NoAdvicePresentedToDriver', 'NetworkSpecificArea'],
};

/** The TimingPointConstraints of a SegmentProfileReference, located by the TimingPoint they reference. */
export function timingPointConstraints(segmentProfile: Element): LocatedKind {
  return {
    name: 'TimingPointConstraints',
    locationOf: (constraint) => {
      const id = constrainedTimingPointId(constraint);
      const timingPoint = timingPoints(segmentProfile).find(
        (candidate) => candidate.getAttribute('TP_ID') === id,
      );
      return timingPoint ? TIMING_POINT.locationOf(timingPoint) : NaN;
    },
    later: [
      'TemporaryConstraints',
      'TemporarySignalConstraints',
      'TrainCharacteristicsRef',
      'ChangeReason',
      'JP_ContextInformation',
    ],
  };
}

/** A location rounded to the 0.1 m that the client writes. */
export function roundLocation(metres: number): number {
  return Math.round(metres * 10) / 10;
}

/** A location or a length as the client writes it: rounded to 0.1 m, with one decimal. */
export function formatLocation(metres: number): string {
  return roundLocation(metres).toFixed(1);
}

/** The SP_Length as the file states it, or NaN. */
export function segmentLength(segmentProfile: Element): number {
  return Number(segmentProfile.getAttribute('SP_Length') ?? NaN);
}

/** Writes the SP_Length when it differs from what the file states. */
export function writeLength(segmentProfile: Element, length: number): void {
  if (segmentLength(segmentProfile) !== length) {
    segmentProfile.setAttribute('SP_Length', formatLocation(length));
  }
}

/** Raises the SP_Length to the location when the file states a smaller one, or none. */
export function raiseLength(segmentProfile: Element, location: number): void {
  if (!(segmentLength(segmentProfile) >= location)) {
    writeLength(segmentProfile, location);
  }
}

/**
 * The largest location, startLocation or endLocation of any element in the SegmentProfile and of
 * any element in its SegmentProfileReference, leaving out the elements in `except` and their
 * content. 0 when nothing has a location.
 */
export function locationFloor(segment: SegmentNodes, except: readonly Element[] = []): number {
  let floor = 0;
  for (const root of [segment.segmentProfile, segment.reference]) {
    for (const element of [root, ...root.querySelectorAll('*')]) {
      if (except.some((excluded) => excluded.contains(element))) {
        continue;
      }
      for (const name of LOCATION_ATTRIBUTES) {
        const value = Number(element.getAttribute(name) ?? NaN);
        if (Number.isFinite(value) && value > floor) {
          floor = value;
        }
      }
    }
  }
  return floor;
}

/**
 * Sets the location of a TimingPoint or Signal within its SegmentProfile, and shifts the
 * TAF_TAP_Location of a Service Point by the same distance. Does not reorder anything: call
 * `placeInLocationOrder` once every location of the edit is written.
 */
export function writeLocation(entry: IndexedJourneyPoint, location: number): void {
  if ('signal' in entry) {
    firstChild(entry.signal, 'Signal_ID')?.setAttribute('location', formatLocation(location));
    return;
  }
  const { timingPoint, tafTapLocation } = entry.nodes;
  const distance = location - entry.point.location;
  timingPoint.setAttribute('location', formatLocation(location));
  for (const name of ['startLocation', 'endLocation']) {
    const value = Number(tafTapLocation?.getAttribute(name) ?? NaN);
    if (Number.isFinite(value)) {
      tafTapLocation?.setAttribute(name, formatLocation(value + distance));
    }
  }
}

/**
 * Re-inserts the elements of the JourneyPoint among their same-name siblings in location order,
 * with the insertion rule a new element uses. An element already in order does not move. A moved
 * element keeps its own whitespace.
 */
export function placeInLocationOrder(entry: IndexedJourneyPoint): void {
  if ('signal' in entry) {
    placeAmongSiblings(entry.signal, SIGNAL);
    return;
  }
  const { timingPoint, tafTapLocation, constraint } = entry.nodes;
  placeAmongSiblings(timingPoint, TIMING_POINT);
  if (tafTapLocation) {
    placeAmongSiblings(tafTapLocation, TAF_TAP_LOCATION);
  }
  placeAmongSiblings(constraint, timingPointConstraints(entry.segment.segmentProfile));
}

/**
 * Gives the JourneyPoints the locations, in the same order. Writes only a location that differs,
 * then moves the changed elements into location order among their siblings.
 */
export function writeLocations(
  entries: readonly IndexedJourneyPoint[],
  locations: readonly number[],
): void {
  const moved = entries.filter((entry, index) => locations[index] !== entry.point.location);
  moved.forEach((entry) => writeLocation(entry, locations[entries.indexOf(entry)]));
  moved.forEach(placeInLocationOrder);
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
): void {
  writeLocations(
    entries,
    locations.filter((_, index) => index !== added),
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

/**
 * The sibling to insert an element of the kind with the location before: the first sibling of
 * the kind at a greater location, or else the first sibling that the XSD sequence puts later.
 */
export function insertionPoint(
  parent: Element,
  kind: LocatedKind,
  location: number,
  except?: Element,
): Element | undefined {
  return children(parent).find(
    (child) =>
      child !== except &&
      ((child.localName === kind.name && kind.locationOf(child) > location) ||
        kind.later.includes(child.localName)),
  );
}

/** The child container, created at the position the XSD sequence requires when it is missing. */
export function ensureChild(parent: Element, name: string, later: readonly string[]): Element {
  return firstChild(parent, name) ?? insertChild(parent, name, later);
}

function placeAmongSiblings(element: Element, kind: LocatedKind): void {
  const parent = element.parentElement;
  if (!parent) {
    return;
  }
  const siblings = children(parent, kind.name);
  const own = kind.locationOf(element);
  const position = siblings.indexOf(element);
  const inOrder = siblings.every((sibling, index) =>
    index < position ? !(kind.locationOf(sibling) > own) : !(kind.locationOf(sibling) < own),
  );
  if (inOrder) {
    return;
  }
  moveElement(element, parent, insertionPoint(parent, kind, own, element));
}
