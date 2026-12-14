import {
  completeLocationCode,
  completeTimingPointId,
  isLocation,
  placeDrop,
  type LocationCode,
  type LocationCodeRefusal,
  type StopSkipPass,
  type TimingPointIdRefusal,
} from '../domain';
import type { IndexedJourneyPoint } from './journey-projection';
import {
  children,
  childText,
  constrainedTimingPointId,
  firstChild,
  readLocationCode,
  segmentLengths,
  tafTapLocations,
  timingPoints,
} from './sfera-xml-lookup';
import { insertChild, removeElement, setOrRemoveAttribute } from './xml-edit';

export type ServicePointEntry = Extract<IndexedJourneyPoint, { nodes: unknown }>;
export type SignalEntry = Extract<IndexedJourneyPoint, { signal: unknown }>;

/**
 * Sets the location of a TimingPoint or Signal within its SegmentProfile. Ignores a value that is
 * not a location. The TAF_TAP_Location of a Service Point shifts by the same distance.
 */
export function setLocation(entry: IndexedJourneyPoint, location: number): void {
  if (!isLocation(location)) {
    return;
  }
  if ('signal' in entry) {
    firstChild(entry.signal, 'Signal_ID')?.setAttribute('location', String(location));
    return;
  }
  const { timingPoint, tafTapLocation } = entry.nodes;
  const distance = location - entry.point.location;
  timingPoint.setAttribute('location', String(location));
  for (const name of ['startLocation', 'endLocation']) {
    const value = Number(tafTapLocation?.getAttribute(name) ?? NaN);
    if (Number.isFinite(value)) {
      tafTapLocation?.setAttribute(name, String(value + distance));
    }
  }
}

/**
 * Moves a JourneyPoint to a new position in the Journey view. It gets the midpoint location of
 * its new neighbours, which replaces any location the user typed. A JourneyPoint the drop rule
 * puts in another SegmentProfile stays where it is: moving it there is not supported.
 */
export function moveJourneyPoint(
  entry: IndexedJourneyPoint,
  entries: readonly IndexedJourneyPoint[],
  toIndex: number,
): void {
  const others = entries.filter((other) => other !== entry);
  const target = placeDrop(
    others[toIndex - 1]?.point,
    others[toIndex]?.point,
    segmentLengths(entries.map(({ segment }) => segment)),
  );
  if (target?.segmentIndex === entry.point.segmentIndex) {
    setLocation(entry, target.location);
  }
}

/** Sets the `visualIdentifier` of the Signal. A blank Signal name removes it. */
export function setSignalName({ signal }: SignalEntry, signalName: string): void {
  const characteristics = firstChild(signal, 'SignalPhysicalCharacteristics');
  if (!signalName.trim() && !characteristics) {
    return;
  }
  setOrRemoveAttribute(
    characteristics ?? insertChild(signal, 'SignalPhysicalCharacteristics', ['Signal_NSPs']),
    'visualIdentifier',
    signalName,
  );
}

/** Replaces the `SignalFunction` elements of the Signal, in the given order. */
export function setSignalFunctions({ signal }: SignalEntry, functions: readonly string[]): void {
  children(signal, 'SignalFunction').forEach(removeElement);
  for (const value of functions) {
    insertChild(signal, 'SignalFunction', [
      'SignalPhysicalCharacteristics',
      'Signal_NSPs',
    ]).textContent = value;
  }
}

/** Sets the `teltsi_PrimaryLocationName` of the TAF_TAP_Location. A blank name removes it. */
export function setName({ nodes }: ServicePointEntry, name: string): void {
  const ident = firstChild(nodes.tafTapLocation, 'TAF_TAP_LocationIdent');
  if (!ident) {
    return;
  }
  const trimmed = name.trim();
  const element = firstChild(ident, 'teltsi_PrimaryLocationName');
  if (!trimmed) {
    if (element) {
      removeElement(element);
    }
    return;
  }
  (
    element ??
    insertChild(ident, 'teltsi_PrimaryLocationName', ['teltsi_LocationSubsidiaryIdentification'])
  ).textContent = trimmed;
}

/**
 * Changes the code of the Service Point's TimingPoint and TAF_TAP_Location, and nothing else.
 * Refuses a code that another TAF_TAP_Location or another TimingPoint of the same SegmentProfile
 * already uses. The same code in another SegmentProfile is another place and does not count.
 */
export function setLocationCode(
  { nodes, segment }: ServicePointEntry,
  code: LocationCode,
): LocationCodeRefusal | undefined {
  const next = completeLocationCode(code);
  if (!next) {
    return { reason: 'locationCodeIncomplete' };
  }
  const otherLocation = tafTapLocations(segment.segmentProfile).find(
    (location) => location !== nodes.tafTapLocation && sameCode(identOf(location), next),
  );
  if (otherLocation) {
    return {
      reason: 'locationCodeInUse',
      usedBy:
        childText(identOf(otherLocation), 'teltsi_PrimaryLocationName') ??
        `${next.countryCode} ${next.primaryLocationCode}`,
    };
  }
  const otherTimingPoint = timingPoints(segment.segmentProfile).find(
    (timingPoint) =>
      timingPoint !== nodes.timingPoint &&
      sameCode(firstChild(timingPoint, 'TAF_TAP_LocationReference'), next),
  );
  if (otherTimingPoint) {
    return { reason: 'locationCodeInUse', usedBy: otherTimingPoint.getAttribute('TP_ID') ?? '' };
  }
  writeCode(firstChild(nodes.timingPoint, 'TAF_TAP_LocationReference'), next);
  writeCode(identOf(nodes.tafTapLocation), next);
  return undefined;
}

/**
 * Changes the TP_ID of the Service Point's TimingPoint and of the constraint of its card, and
 * nothing else. Refuses a TP_ID that another TimingPoint of the same SegmentProfile or another
 * constraint of the same SegmentProfileReference has. The same TP_ID in another SegmentProfile is
 * another Service Point and does not count. Unmodeled content keeps the old TP_ID.
 */
export function setTimingPointId(
  { nodes, segment }: ServicePointEntry,
  timingPointId: string,
): TimingPointIdRefusal | undefined {
  const next = completeTimingPointId(timingPointId);
  if (!next) {
    return { reason: 'timingPointIdBlank' };
  }
  const inUse =
    timingPoints(segment.segmentProfile).some(
      (timingPoint) =>
        timingPoint !== nodes.timingPoint && timingPoint.getAttribute('TP_ID') === next,
    ) ||
    children(segment.reference, 'TimingPointConstraints').some(
      (constraint) =>
        constraint !== nodes.constraint && constrainedTimingPointId(constraint) === next,
    );
  if (inUse) {
    return {
      reason: 'timingPointIdInUse',
      segmentProfileId: segment.segmentProfile.getAttribute('SP_ID') ?? '',
    };
  }
  nodes.timingPoint.setAttribute('TP_ID', next);
  firstChild(firstChild(nodes.constraint, 'TimingPointReference'), 'TP_ID_Reference')?.setAttribute(
    'TP_ID',
    next,
  );
  return undefined;
}

/** Sets stop, skip or pass on the JourneyProfile constraint of this Service Point. */
export function setStopSkipPass({ nodes }: ServicePointEntry, value: StopSkipPass): void {
  nodes.constraint.setAttribute('TP_StopSkipPass', value);
}

function identOf(location: Element | undefined): Element | undefined {
  return firstChild(location, 'TAF_TAP_LocationIdent');
}

function sameCode(element: Element | undefined, code: LocationCode): boolean {
  const own = readLocationCode(element);
  return (
    !!own.countryCode &&
    own.countryCode === code.countryCode &&
    own.primaryLocationCode === code.primaryLocationCode
  );
}

/** Writes the code into a TAF_TAP_LocationIdent or TAF_TAP_LocationReference. */
function writeCode(element: Element | undefined, code: LocationCode): void {
  if (!element) {
    return;
  }
  const country =
    firstChild(element, 'teltsi_CountryCodeISO') ??
    insertChild(element, 'teltsi_CountryCodeISO', [
      'teltsi_LocationPrimaryCode',
      'teltsi_PrimaryLocationName',
    ]);
  country.textContent = code.countryCode;
  const primary =
    firstChild(element, 'teltsi_LocationPrimaryCode') ??
    insertChild(element, 'teltsi_LocationPrimaryCode', ['teltsi_PrimaryLocationName']);
  primary.textContent = code.primaryLocationCode;
}

export function setAbbreviation({ nodes }: ServicePointEntry, abbreviation: string): void {
  if (nodes.tafTapLocation) {
    setOrRemoveAttribute(nodes.tafTapLocation, 'TAF_TAP_location_abbreviation', abbreviation);
  }
}
