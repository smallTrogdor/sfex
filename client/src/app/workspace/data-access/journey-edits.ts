import type { JourneyFiles } from './journey-files';
import type { IndexedRow } from './journey-projection';
import { children, childText, firstChild } from './sfera-xml-lookup';
import { insertChild, removeElement, setOrRemoveAttribute } from './xml-edit';

export type ServicePointEntry = Extract<IndexedRow, { nodes: unknown }>;
export type SignalEntry = Extract<IndexedRow, { signal: unknown }>;

/**
 * Sets the location of a TimingPoint or Signal within its SegmentProfile. A TAF_TAP_Location in
 * the same SegmentProfile as the TimingPoint shifts by the same distance.
 */
export function setLocation(entry: IndexedRow, location: number): void {
  if ('signal' in entry) {
    firstChild(entry.signal, 'Signal_ID')?.setAttribute('location', String(location));
    return;
  }
  const { timingPoint, tafTapLocation } = entry.nodes;
  const distance = location - entry.row.location;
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

export interface LocationCode {
  readonly countryCode: string;
  readonly primaryLocationCode: string;
}

/** Why a location code was not changed. */
export type LocationCodeRefusal =
  | { readonly reason: 'locationCodeIncomplete' }
  | { readonly reason: 'locationCodeInUse'; readonly usedBy: string };

/**
 * Changes the code of the Service Point's TAF_TAP_Location and of every TimingPoint in the Journey
 * that refers to it. Without a TAF_TAP_Location, changes only this TimingPoint's reference.
 */
export function setLocationCode(
  { nodes }: ServicePointEntry,
  files: JourneyFiles,
  code: LocationCode,
): LocationCodeRefusal | undefined {
  const next = {
    countryCode: code.countryCode.trim(),
    primaryLocationCode: code.primaryLocationCode.trim(),
  };
  if (!next.countryCode || !next.primaryLocationCode) {
    return { reason: 'locationCodeIncomplete' };
  }
  const segmentProfiles = files.segmentProfiles.map((document) => document.xml.documentElement);
  const inUse = segmentProfiles
    .flatMap((profile) => children(firstChild(profile, 'SP_Areas'), 'TAF_TAP_Location'))
    .find((location) => location !== nodes.tafTapLocation && sameCode(identOf(location), next));
  if (inUse) {
    const ident = identOf(inUse);
    return {
      reason: 'locationCodeInUse',
      usedBy:
        childText(ident, 'teltsi_PrimaryLocationName') ??
        `${next.countryCode} ${next.primaryLocationCode}`,
    };
  }
  const ownReference = firstChild(nodes.timingPoint, 'TAF_TAP_LocationReference');
  const ident = identOf(nodes.tafTapLocation);
  if (!ident) {
    writeCode(ownReference, next);
    return undefined;
  }
  const previous = readCode(ident);
  segmentProfiles
    .flatMap((profile) => children(firstChild(profile, 'SP_Points'), 'TimingPoint'))
    .map((timingPoint) => firstChild(timingPoint, 'TAF_TAP_LocationReference'))
    .filter((reference) => sameCode(reference, previous))
    .forEach((reference) => writeCode(reference, next));
  writeCode(ident, next);
  return undefined;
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
