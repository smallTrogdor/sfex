import type { Redistribution } from '../domain';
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

// The children that the XSD sequences put after the element being placed.
export const AFTER_SP_POINTS = [
  'SP_Areas',
  'SP_Characteristics',
  'SP_ContextInformation',
  'SP_NextSP',
];
export const AFTER_SP_AREAS = AFTER_SP_POINTS.slice(1);
export const AFTER_TIMING_POINTS = [
  'Signal',
  'BaliseGroup',
  'VirtualBalise',
  'UnprotectedLevelCrossingStop',
  'NetworkSpecificPoint',
];
export const AFTER_SIGNALS = AFTER_TIMING_POINTS.slice(1);
export const AFTER_TAF_TAP_LOCATIONS = [
  'GuardRails',
  'BatteryChargingArea',
  'NoAdvicePresentedToDriver',
  'NetworkSpecificArea',
];
export const AFTER_TIMING_POINT_CONSTRAINTS = [
  'TemporaryConstraints',
  'TemporarySignalConstraints',
  'TrainCharacteristicsRef',
  'ChangeReason',
  'JP_ContextInformation',
];

/** A location or a length as the client writes it: rounded to 0.1 m, with one decimal. */
export function formatLocation(metres: number): string {
  return (Math.round(metres * 10) / 10).toFixed(1);
}

export function roundLocation(metres: number): number {
  return Math.round(metres * 10) / 10;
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
    placeAmongSiblings(entry.signal, signalLocation, AFTER_SIGNALS);
    return;
  }
  const { timingPoint, tafTapLocation, constraint } = entry.nodes;
  placeAmongSiblings(timingPoint, timingPointLocation, AFTER_TIMING_POINTS);
  if (tafTapLocation) {
    placeAmongSiblings(tafTapLocation, areaLocation, AFTER_TAF_TAP_LOCATIONS);
  }
  placeAmongSiblings(
    constraint,
    constrainedLocationIn(entry.segment.segmentProfile),
    AFTER_TIMING_POINT_CONSTRAINTS,
  );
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
  const moved = entries.filter((entry, index) => {
    const location = locations[added !== undefined && index >= added ? index + 1 : index];
    return location !== entry.point.location;
  });
  moved.forEach((entry) => {
    const index = entries.indexOf(entry);
    writeLocation(entry, locations[added !== undefined && index >= added ? index + 1 : index]);
  });
  moved.forEach(placeInLocationOrder);
  writeLength(segment.segmentProfile, length);
}

/**
 * The sibling to insert an element with the location before: the first sibling of the same name
 * at a greater location, or else the first sibling that the XSD sequence puts later.
 */
export function insertionPoint(
  parent: Element,
  name: string,
  locationOf: (sibling: Element) => number,
  location: number,
  later: readonly string[],
  except?: Element,
): Element | undefined {
  return children(parent).find(
    (child) =>
      child !== except &&
      ((child.localName === name && locationOf(child) > location) ||
        later.includes(child.localName)),
  );
}

/** The child container, created at the position the XSD sequence requires when it is missing. */
export function ensureChild(parent: Element, name: string, later: readonly string[]): Element {
  return firstChild(parent, name) ?? insertChild(parent, name, later);
}

export function timingPointLocation(timingPoint: Element): number {
  return Number(timingPoint.getAttribute('location') ?? NaN);
}

export function signalLocation(signal: Element): number {
  return Number(firstChild(signal, 'Signal_ID')?.getAttribute('location') ?? NaN);
}

export function areaLocation(area: Element): number {
  return Number(area.getAttribute('startLocation') ?? NaN);
}

/** The location of the TimingPoint in the SegmentProfile that a TimingPointConstraints references. */
export function constrainedLocationIn(segmentProfile: Element): (constraint: Element) => number {
  return (constraint) => {
    const id = constrainedTimingPointId(constraint);
    const timingPoint = timingPoints(segmentProfile).find(
      (candidate) => candidate.getAttribute('TP_ID') === id,
    );
    return timingPoint ? timingPointLocation(timingPoint) : NaN;
  };
}

function placeAmongSiblings(
  element: Element,
  locationOf: (sibling: Element) => number,
  later: readonly string[],
): void {
  const parent = element.parentElement;
  if (!parent) {
    return;
  }
  const siblings = children(parent, element.localName);
  const own = locationOf(element);
  const position = siblings.indexOf(element);
  const inOrder = siblings.every((sibling, index) =>
    index < position ? !(locationOf(sibling) > own) : !(locationOf(sibling) < own),
  );
  if (inOrder) {
    return;
  }
  const next = insertionPoint(
    parent,
    element.localName,
    locationOf,
    locationOf(element),
    later,
    element,
  );
  moveElement(element, parent, next);
}
