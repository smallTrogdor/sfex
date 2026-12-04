import {
  completeLocationCode,
  isLocation,
  placeDrop,
  type LocationCode,
  type LocationCodeRefusal,
  type StopSkipPass,
} from '../domain';
import type { JourneyFiles } from './journey-files';
import type { IndexedJourneyPoint } from './journey-projection';
import { children, childText, firstChild } from './sfera-xml-lookup';
import { insertChild, removeElement, setOrRemoveAttribute } from './xml-edit';

export type ServicePointEntry = Extract<IndexedJourneyPoint, { nodes: unknown }>;
export type SignalEntry = Extract<IndexedJourneyPoint, { signal: unknown }>;

/**
 * Sets the location of a TimingPoint or Signal within its SegmentProfile. Ignores a value that is
 * not a location. A TAF_TAP_Location in the same SegmentProfile as the TimingPoint shifts by the
 * same distance.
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
  if (tafTapLocation?.ownerDocument === timingPoint.ownerDocument) {
    for (const name of ['startLocation', 'endLocation']) {
      const value = Number(tafTapLocation.getAttribute(name) ?? NaN);
      if (Number.isFinite(value)) {
        tafTapLocation.setAttribute(name, String(value + distance));
      }
    }
  }
}

/**
 * Moves a JourneyPoint to a new position in the Journey view. It gets the midpoint location of its new
 * neighbours, which replaces any location the user typed. A JourneyPoint the drop rule puts in another
 * SegmentProfile stays where it is: moving it there is not supported.
 */
export function moveJourneyPoint(
  entry: IndexedJourneyPoint,
  entries: readonly IndexedJourneyPoint[],
  toIndex: number,
): void {
  const others = entries.filter((other) => other !== entry);
  // A SegmentProfile without a valid SP_Length is left out, and placeDrop then ends at the JourneyPoint above.
  const segmentLengths = new Map(
    entries
      .map(({ segment }): [number, number] => [
        segment.segmentIndex,
        Number(segment.segmentProfile.getAttribute('SP_Length') ?? NaN),
      ])
      .filter(([, length]) => Number.isFinite(length)),
  );
  const target = placeDrop(others[toIndex - 1]?.point, others[toIndex]?.point, segmentLengths);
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
 * Changes the code of the Service Point's TAF_TAP_Location and of every TimingPoint in the Journey
 * that refers to it. Without a TAF_TAP_Location, changes only this TimingPoint's reference.
 * Refuses a code that another TAF_TAP_Location or another TimingPoint already uses.
 */
export function setLocationCode(
  { nodes }: ServicePointEntry,
  files: JourneyFiles,
  code: LocationCode,
): LocationCodeRefusal | undefined {
  const next = completeLocationCode(code);
  if (!next) {
    return { reason: 'locationCodeIncomplete' };
  }
  const segmentProfiles = files.segmentProfiles.map((document) => document.xml.documentElement);
  const otherLocation = segmentProfiles
    .flatMap((profile) => children(firstChild(profile, 'SP_Areas'), 'TAF_TAP_Location'))
    .find((location) => location !== nodes.tafTapLocation && sameCode(identOf(location), next));
  if (otherLocation) {
    return {
      reason: 'locationCodeInUse',
      usedBy:
        childText(identOf(otherLocation), 'teltsi_PrimaryLocationName') ??
        `${next.countryCode} ${next.primaryLocationCode}`,
    };
  }
  const ownReference = firstChild(nodes.timingPoint, 'TAF_TAP_LocationReference');
  const ident = identOf(nodes.tafTapLocation);
  const previous = readCode(ident ?? ownReference);
  // With a TAF_TAP_Location, every reference to it changes. Without one, only this TimingPoint's.
  const changing = (reference: Element | undefined) =>
    ident ? sameCode(reference, previous) : reference === ownReference;
  const timingPoints = segmentProfiles.flatMap((profile) =>
    children(firstChild(profile, 'SP_Points'), 'TimingPoint'),
  );
  const otherTimingPoint = timingPoints.find((timingPoint) => {
    const reference = firstChild(timingPoint, 'TAF_TAP_LocationReference');
    return sameCode(reference, next) && !changing(reference);
  });
  if (otherTimingPoint) {
    return { reason: 'locationCodeInUse', usedBy: otherTimingPoint.getAttribute('TP_ID') ?? '' };
  }
  timingPoints
    .map((timingPoint) => firstChild(timingPoint, 'TAF_TAP_LocationReference'))
    .filter(changing)
    .forEach((reference) => writeCode(reference, next));
  writeCode(ident, next);
  return undefined;
}

/** Sets stop, skip or pass on the JourneyProfile constraint of this Service Point. */
export function setStopSkipPass({ nodes }: ServicePointEntry, value: StopSkipPass): void {
  nodes.constraint.setAttribute('TP_StopSkipPass', value);
}

function identOf(location: Element | undefined): Element | undefined {
  return firstChild(location, 'TAF_TAP_LocationIdent');
}

function readCode(element: Element | undefined): LocationCode {
  return {
    countryCode: childText(element, 'teltsi_CountryCodeISO') ?? '',
    primaryLocationCode: childText(element, 'teltsi_LocationPrimaryCode') ?? '',
  };
}

function sameCode(element: Element | undefined, code: LocationCode): boolean {
  const own = readCode(element);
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
