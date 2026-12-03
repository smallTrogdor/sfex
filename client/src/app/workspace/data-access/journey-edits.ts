// PROTOTYPE (prototype/xml-projection): edits that change every file of a Service Point together.
// Each function changes the documents it receives. The store passes copies.

import {
  generateSignalId,
  generateTimingPointId,
  nextPrimaryCode,
  type DropTarget,
  type ServicePointChanges,
  type ServicePointRow,
  type SignalRow,
} from '../domain';
import {
  constrainedTimingPointId,
  constraints,
  indexJourney,
  locationCodeKey,
  referencedLocationCode,
  segmentProfileId,
  signals,
  tafTapLocations,
  timingPoints,
  type IndexedSegment,
  type JourneyIndex,
  type LocationCode,
} from './journey-index';
import type { SferaDocument } from './sfera-documents';
import {
  childElements,
  createElement,
  ensureChild,
  firstChild,
  insertOrdered,
  numberAttribute,
  removeElement,
  setChildText,
  setOrRemoveAttribute,
} from './sfera-xml';

export type EditResult = { readonly ok: true } | { readonly ok: false; readonly message: string };

const OK: EditResult = { ok: true };
const NEW_SERVICE_POINT_NAME = 'New Service Point';
const NEW_SERVICE_POINT_COUNTRY = 'CH';

/** Moves a Service Point or Signal to a SegmentProfile and location. */
export function moveRow(
  documents: readonly SferaDocument[],
  row: ServicePointRow | SignalRow,
  target: DropTarget,
): EditResult {
  const index = indexJourney(documents);
  const source = index && segmentAt(index, row.segmentIndex);
  const destination = index && segmentAt(index, target.segmentIndex);
  if (!index || !source || !destination) {
    return fail('The SegmentProfile of this row is not loaded.');
  }
  return row.kind === 'servicePoint'
    ? moveServicePoint(index, source, destination, row.timingPointId, target.location)
    : moveSignal(source, destination, row.physicalId, target.location);
}

export function addServicePoint(
  documents: readonly SferaDocument[],
  target: DropTarget,
  random: () => number,
): EditResult {
  const index = indexJourney(documents);
  const segment = index && segmentAt(index, target.segmentIndex);
  if (!index || !segment) {
    return fail('Load a JourneyProfile and its SegmentProfiles first.');
  }
  const usedIds = new Set(
    index.segments.flatMap((s) => timingPoints(s.profile).map((p) => p.getAttribute('TP_ID'))),
  );
  let id = generateTimingPointId(random);
  while (usedIds.has(id)) {
    id = generateTimingPointId(random);
  }
  const usedCodes = new Set(
    [...tafTapLocations(index.segments).keys()]
      .filter((key) => key.startsWith(`${NEW_SERVICE_POINT_COUNTRY}|`))
      .map((key) => key.split('|')[1]),
  );
  const code = { countryCode: NEW_SERVICE_POINT_COUNTRY, primaryCode: nextPrimaryCode(usedCodes) };
  const location = formatLocation(target.location);
  const spDoc = segment.profile.ownerDocument;
  const point = createElement(spDoc, 'TimingPoint', { TP_ID: id, location }, [
    locationCodeElement(spDoc, 'TAF_TAP_LocationReference', code),
  ]);
  insertOrdered(ensureChild(segment.profile, 'SP_Points'), point, locationOf);
  const taf = createElement(
    spDoc,
    'TAF_TAP_Location',
    { startEndQualifier: 'StartsEnds', startLocation: location, endLocation: location },
    [locationCodeElement(spDoc, 'TAF_TAP_LocationIdent', code, NEW_SERVICE_POINT_NAME)],
  );
  insertOrdered(ensureChild(segment.profile, 'SP_Areas'), taf, areaStart);
  const jpDoc = segment.reference.ownerDocument;
  const constraint = createElement(
    jpDoc,
    'TimingPointConstraints',
    { TP_StopSkipPass: 'Stopping_Point' },
    [
      createElement(jpDoc, 'TimingPointReference', {}, [
        createElement(jpDoc, 'TP_ID_Reference', { TP_ID: id }),
      ]),
    ],
  );
  insertOrdered(segment.reference, constraint, constraintLocation(segment.profile));
  return OK;
}

export function addSignal(
  documents: readonly SferaDocument[],
  target: DropTarget,
  random: () => number,
): EditResult {
  const index = indexJourney(documents);
  const segment = index && segmentAt(index, target.segmentIndex);
  if (!index || !segment) {
    return fail('Load a JourneyProfile and its SegmentProfiles first.');
  }
  const usedIds = new Set(index.segments.flatMap((s) => signals(s.profile).map(physicalIdOf)));
  let id = generateSignalId(random);
  while (usedIds.has(id)) {
    id = generateSignalId(random);
  }
  const doc = segment.profile.ownerDocument;
  const signal = createElement(doc, 'Signal', {}, [
    createElement(doc, 'Signal_ID', {
      signal_ID_Physical: id,
      location: formatLocation(target.location),
    }),
  ]);
  insertOrdered(ensureChild(segment.profile, 'SP_Points'), signal, locationOf);
  return OK;
}

export function updateServicePoint(
  documents: readonly SferaDocument[],
  row: ServicePointRow,
  changes: ServicePointChanges,
): EditResult {
  const index = indexJourney(documents);
  const segment = index && segmentAt(index, row.segmentIndex);
  const point = segment && findTimingPoint(segment, row.timingPointId);
  if (!index || !segment || !point) {
    return fail('This Service Point is no longer in the files.');
  }
  const newCode = {
    countryCode: changes.countryCode.trim(),
    primaryCode: changes.primaryCode.trim(),
  };
  if (!newCode.countryCode || !newCode.primaryCode) {
    return fail('A Service Point needs a country code and a primary location code.');
  }
  const locations = tafTapLocations(index.segments);
  const oldCode = referencedLocationCode(point);
  let taf = oldCode && locations.get(locationCodeKey(oldCode));
  const codeChanged = !oldCode || locationCodeKey(oldCode) !== locationCodeKey(newCode);
  if (codeChanged && locations.has(locationCodeKey(newCode))) {
    return fail(
      `Another TAF_TAP_Location already uses ${newCode.countryCode} ${newCode.primaryCode}.`,
    );
  }
  if (!taf) {
    const location = point.getAttribute('location') ?? '0';
    taf = createElement(
      segment.profile.ownerDocument,
      'TAF_TAP_Location',
      { startEndQualifier: 'StartsEnds', startLocation: location, endLocation: location },
      [locationCodeElement(segment.profile.ownerDocument, 'TAF_TAP_LocationIdent', newCode)],
    );
    insertOrdered(ensureChild(segment.profile, 'SP_Areas'), taf, areaStart);
  }
  if (codeChanged) {
    writeLocationCode(ensureChild(taf, 'TAF_TAP_LocationIdent'), newCode);
    // Every TimingPoint that referred to the old code follows, in every SegmentProfile.
    const referrers = index.segments
      .flatMap((s) => timingPoints(s.profile))
      .filter((p) => {
        const code = referencedLocationCode(p);
        return (
          p === point || (oldCode && code && locationCodeKey(code) === locationCodeKey(oldCode))
        );
      });
    for (const referrer of referrers) {
      writeLocationCode(ensureChild(referrer, 'TAF_TAP_LocationReference'), newCode);
    }
  }
  const ident = ensureChild(taf, 'TAF_TAP_LocationIdent');
  if (changes.name.trim()) {
    setChildText(ident, 'teltsi_PrimaryLocationName', changes.name.trim());
  } else {
    const name = firstChild(ident, 'teltsi_PrimaryLocationName');
    if (name) {
      removeElement(name);
    }
  }
  setOrRemoveAttribute(taf, 'TAF_TAP_location_abbreviation', changes.abbreviation.trim());
  findConstraint(segment, row.timingPointId)?.setAttribute('TP_StopSkipPass', changes.stopSkipPass);
  return OK;
}

export function updateSignalFunctions(
  documents: readonly SferaDocument[],
  row: SignalRow,
  functions: readonly string[],
): EditResult {
  const index = indexJourney(documents);
  const segment = index && segmentAt(index, row.segmentIndex);
  const signal =
    segment && signals(segment.profile).find((s) => physicalIdOf(s) === row.physicalId);
  if (!signal) {
    return fail('This Signal is no longer in the files.');
  }
  childElements(signal, 'SignalFunction').forEach(removeElement);
  for (const value of functions) {
    insertOrdered(signal, createElement(signal.ownerDocument, 'SignalFunction', {}, [value]));
  }
  return OK;
}

function moveServicePoint(
  index: JourneyIndex,
  source: IndexedSegment,
  destination: IndexedSegment,
  timingPointId: string,
  newLocation: number,
): EditResult {
  const point = findTimingPoint(source, timingPointId);
  if (!point) {
    return fail(`TimingPoint ${timingPointId} is no longer in the files.`);
  }
  const changesSegment = source !== destination;
  if (changesSegment && findTimingPoint(destination, timingPointId)) {
    return fail(
      `SegmentProfile ${segmentProfileId(destination.profile)} already has a TimingPoint ${timingPointId}.`,
    );
  }
  const oldLocation = numberAttribute(point, 'location');
  const code = referencedLocationCode(point);
  const taf = code && tafTapLocations(index.segments).get(locationCodeKey(code));
  const tafWasInSource = !!taf && taf.ownerDocument === source.profile.ownerDocument;
  const constraint = findConstraint(source, timingPointId);

  removeElement(point);
  point.setAttribute('location', formatLocation(newLocation));
  insertOrdered(ensureChild(destination.profile, 'SP_Points'), point, locationOf);

  if (taf) {
    // The area keeps its offset from the TimingPoint when it lived in the same SegmentProfile.
    // A TAF_TAP_Location from another SegmentProfile becomes a point at the new location.
    if (tafWasInSource) {
      shiftArea(taf, newLocation - oldLocation);
    } else if (changesSegment && taf.ownerDocument !== destination.profile.ownerDocument) {
      taf.setAttribute('startLocation', formatLocation(newLocation));
      taf.setAttribute('endLocation', formatLocation(newLocation));
    }
    if (changesSegment && taf.ownerDocument !== destination.profile.ownerDocument) {
      // Inserting into another document adopts the node.
      removeElement(taf);
      insertOrdered(ensureChild(destination.profile, 'SP_Areas'), taf, areaStart);
    } else if (tafWasInSource) {
      const areas = taf.parentElement;
      removeElement(taf);
      if (areas) {
        insertOrdered(areas, taf, areaStart);
      }
    }
  }
  if (constraint) {
    removeElement(constraint);
    insertOrdered(destination.reference, constraint, constraintLocation(destination.profile));
  }
  return OK;
}

function moveSignal(
  source: IndexedSegment,
  destination: IndexedSegment,
  physicalId: string,
  newLocation: number,
): EditResult {
  const signal = signals(source.profile).find((s) => physicalIdOf(s) === physicalId);
  if (!signal) {
    return fail(`Signal ${physicalId} is no longer in the files.`);
  }
  removeElement(signal);
  firstChild(signal, 'Signal_ID')?.setAttribute('location', formatLocation(newLocation));
  insertOrdered(ensureChild(destination.profile, 'SP_Points'), signal, locationOf);
  return OK;
}

function segmentAt(index: JourneyIndex, segmentIndex: number): IndexedSegment | undefined {
  return index.segments.find((segment) => segment.segmentIndex === segmentIndex);
}

function findTimingPoint(segment: IndexedSegment, id: string): Element | undefined {
  return timingPoints(segment.profile).find((point) => point.getAttribute('TP_ID') === id);
}

function findConstraint(segment: IndexedSegment, id: string): Element | undefined {
  return constraints(segment.reference).find((c) => constrainedTimingPointId(c) === id);
}

function physicalIdOf(signal: Element): string {
  return firstChild(signal, 'Signal_ID')?.getAttribute('signal_ID_Physical') ?? '';
}

function locationOf(element: Element): number {
  return element.localName === 'Signal'
    ? numberAttribute(firstChild(element, 'Signal_ID'), 'location')
    : numberAttribute(element, 'location');
}

function areaStart(element: Element): number {
  return numberAttribute(element, 'startLocation');
}

/** Sorts TimingPointConstraints by the location of their TimingPoint in the SegmentProfile. */
function constraintLocation(profile: Element): (constraint: Element) => number {
  return (constraint) => {
    const id = constrainedTimingPointId(constraint);
    const point = timingPoints(profile).find((p) => p.getAttribute('TP_ID') === id);
    return point ? numberAttribute(point, 'location') : Number.NaN;
  };
}

function shiftArea(area: Element, delta: number): void {
  for (const name of ['startLocation', 'endLocation']) {
    if (area.hasAttribute(name)) {
      area.setAttribute(name, formatLocation(Math.max(0, numberAttribute(area, name) + delta)));
    }
  }
}

function locationCodeElement(
  doc: Document,
  name: string,
  code: LocationCode,
  locationName?: string,
): Element {
  return createElement(doc, name, {}, [
    createElement(doc, 'teltsi_CountryCodeISO', {}, [code.countryCode]),
    createElement(doc, 'teltsi_LocationPrimaryCode', {}, [code.primaryCode]),
    ...(locationName ? [createElement(doc, 'teltsi_PrimaryLocationName', {}, [locationName])] : []),
  ]);
}

function writeLocationCode(element: Element, code: LocationCode): void {
  setChildText(element, 'teltsi_CountryCodeISO', code.countryCode);
  setChildText(element, 'teltsi_LocationPrimaryCode', code.primaryCode);
}

function formatLocation(location: number): string {
  return String(location);
}

function fail(message: string): EditResult {
  return { ok: false, message };
}
