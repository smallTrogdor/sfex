import {
  completeLocationCode,
  generateSignalId,
  generateTimingPointId,
  NEW_SERVICE_POINT_COUNTRY,
  nextPrimaryLocationCode,
  placeDrop,
  type JourneyPointDraft,
  type LocationCode,
  type LocationCodeRefusal,
} from '../domain';
import type { JourneyFiles } from './journey-files';
import { servicePointKey, signalKey, type IndexedJourneyPoint } from './journey-projection';
import {
  allPoints,
  children,
  childText,
  firstChild,
  lookUpJourney,
  readLocationCode,
  segmentLengths,
  tafTapLocations,
  timingPoints,
  type SegmentNodes,
} from './sfera-xml-lookup';
import { insertChild, insertTree, type XmlTree } from './xml-edit';

/** Why an add was refused. `noPlace` means there is no SegmentProfile to add to. */
export type AddRefusal = LocationCodeRefusal | { readonly reason: 'noPlace' };

export type AddResult =
  | { readonly ok: true; readonly key: string }
  | { readonly ok: false; readonly refusal: AddRefusal };

/** Where a JourneyPoint added at a gap lands. */
export interface AddPlace {
  readonly segment: SegmentNodes;
  readonly location: number;
}

type ServicePointDraft = Extract<JourneyPointDraft, { kind: 'servicePoint' }>;
type SignalDraft = Extract<JourneyPointDraft, { kind: 'signal' }>;

// The children that the XSD sequences put after the element being added.
const AFTER_SP_POINTS = ['SP_Areas', 'SP_Characteristics', 'SP_ContextInformation', 'SP_NextSP'];
const AFTER_SP_AREAS = AFTER_SP_POINTS.slice(1);
const AFTER_TIMING_POINTS = [
  'Signal',
  'BaliseGroup',
  'VirtualBalise',
  'UnprotectedLevelCrossingStop',
  'NetworkSpecificPoint',
];
const AFTER_SIGNALS = AFTER_TIMING_POINTS.slice(1);
const AFTER_TAF_TAP_LOCATIONS = [
  'GuardRails',
  'BatteryChargingArea',
  'NoAdvicePresentedToDriver',
  'NetworkSpecificArea',
];
const AFTER_TIMING_POINT_CONSTRAINTS = [
  'TemporaryConstraints',
  'TemporarySignalConstraints',
  'TrainCharacteristicsRef',
  'ChangeReason',
  'JP_ContextInformation',
];

/** Gap n sits above JourneyPoint n of the Journey view, so the last gap is below the last one. */
export function placeAtGap(
  files: JourneyFiles,
  entries: readonly IndexedJourneyPoint[],
  gap: number,
): AddPlace | undefined {
  const segments = lookUpJourney(files);
  // Without JourneyPoints, only the first SegmentProfile may take the new one.
  const target = placeDrop(
    entries[gap - 1]?.point,
    entries[gap]?.point,
    segmentLengths(entries.length > 0 ? segments : segments.slice(0, 1)),
  );
  const segment = segments.find((candidate) => candidate.segmentIndex === target?.segmentIndex);
  return target && segment ? { segment, location: target.location } : undefined;
}

/**
 * The lowest CH primary location code that no TAF_TAP_Location or TimingPoint of the Journey uses.
 * A code only has to be unique per SegmentProfile, but a new place should collide nowhere.
 */
export function suggestPrimaryLocationCode(files: JourneyFiles): string {
  return nextPrimaryLocationCode(
    new Set(
      files.segmentProfiles
        .flatMap(({ xml }) => locationCodes(xml.documentElement))
        .filter((code) => code.countryCode === NEW_SERVICE_POINT_COUNTRY)
        .map((code) => code.primaryLocationCode),
    ),
  );
}

/**
 * Adds the drafted JourneyPoint at the gap. A Service Point gets a TimingPoint and a
 * TAF_TAP_Location in the SegmentProfile, and a TimingPointConstraints in the JourneyProfile.
 * Refuses a location code that a TAF_TAP_Location or a TimingPoint of that SegmentProfile uses.
 */
export function addJourneyPoint(
  draft: JourneyPointDraft,
  files: JourneyFiles,
  entries: readonly IndexedJourneyPoint[],
  gap: number,
  random: () => number,
): AddResult {
  const place = placeAtGap(files, entries, gap);
  if (!place) {
    return { ok: false, refusal: { reason: 'noPlace' } };
  }
  const segmentProfileId = place.segment.segmentProfile.getAttribute('SP_ID') ?? '';
  if (draft.kind === 'signal') {
    return { ok: true, key: signalKey(segmentProfileId, addSignal(draft, files, place, random)) };
  }
  const code = completeLocationCode(draft);
  if (!code) {
    return { ok: false, refusal: { reason: 'locationCodeIncomplete' } };
  }
  const conflict = locationCodes(place.segment.segmentProfile).find(
    (used) =>
      used.countryCode === code.countryCode &&
      used.primaryLocationCode === code.primaryLocationCode,
  );
  if (conflict) {
    return { ok: false, refusal: { reason: 'locationCodeInUse', usedBy: conflict.usedBy } };
  }
  return {
    ok: true,
    key: servicePointKey(segmentProfileId, addServicePoint(draft, code, files, place, random)),
  };
}

function addServicePoint(
  draft: ServicePointDraft,
  code: LocationCode,
  files: JourneyFiles,
  { segment, location }: AddPlace,
  random: () => number,
): string {
  // A generated id is unique in the whole Journey, although it only has to be per SegmentProfile.
  const id = uniqueId(
    generateTimingPointId,
    random,
    allPoints(files, 'TimingPoint').map((timingPoint) => timingPoint.getAttribute('TP_ID')),
  );
  const at = String(location);
  const codeTrees: XmlTree[] = [
    { name: 'teltsi_CountryCodeISO', text: code.countryCode },
    { name: 'teltsi_LocationPrimaryCode', text: code.primaryLocationCode },
  ];
  const name = draft.name.trim();
  const abbreviation = draft.abbreviation.trim();

  const points = ensureChild(segment.segmentProfile, 'SP_Points', AFTER_SP_POINTS);
  insertTree(
    points,
    {
      name: 'TimingPoint',
      attributes: { TP_ID: id, location: at },
      children: [{ name: 'TAF_TAP_LocationReference', children: codeTrees }],
    },
    firstAfter(points, 'TimingPoint', timingPointLocation, location, AFTER_TIMING_POINTS),
  );

  const areas = ensureChild(segment.segmentProfile, 'SP_Areas', AFTER_SP_AREAS);
  insertTree(
    areas,
    {
      name: 'TAF_TAP_Location',
      attributes: {
        startEndQualifier: 'StartsEnds',
        startLocation: at,
        endLocation: at,
        ...(abbreviation && { TAF_TAP_location_abbreviation: abbreviation }),
      },
      children: [
        {
          name: 'TAF_TAP_LocationIdent',
          children: [
            ...codeTrees,
            ...(name ? [{ name: 'teltsi_PrimaryLocationName', text: name }] : []),
          ],
        },
      ],
    },
    firstAfter(
      areas,
      'TAF_TAP_Location',
      (area) => Number(area.getAttribute('startLocation') ?? NaN),
      location,
      AFTER_TAF_TAP_LOCATIONS,
    ),
  );

  const constrainedLocation = (constraint: Element) => {
    const reference = firstChild(firstChild(constraint, 'TimingPointReference'), 'TP_ID_Reference');
    const timingPoint = children(points, 'TimingPoint').find(
      (candidate) => candidate.getAttribute('TP_ID') === reference?.getAttribute('TP_ID'),
    );
    return timingPoint ? timingPointLocation(timingPoint) : NaN;
  };
  insertTree(
    segment.reference,
    {
      name: 'TimingPointConstraints',
      attributes: { TP_StopSkipPass: draft.stopSkipPass },
      children: [
        {
          name: 'TimingPointReference',
          children: [{ name: 'TP_ID_Reference', attributes: { TP_ID: id } }],
        },
      ],
    },
    firstAfter(
      segment.reference,
      'TimingPointConstraints',
      constrainedLocation,
      location,
      AFTER_TIMING_POINT_CONSTRAINTS,
    ),
  );
  return id;
}

function addSignal(
  draft: SignalDraft,
  files: JourneyFiles,
  { segment, location }: AddPlace,
  random: () => number,
): string {
  const id = uniqueId(
    generateSignalId,
    random,
    allPoints(files, 'Signal').map((signal) =>
      firstChild(signal, 'Signal_ID')?.getAttribute('signal_ID_Physical'),
    ),
  );
  const signalName = draft.signalName.trim();
  const points = ensureChild(segment.segmentProfile, 'SP_Points', AFTER_SP_POINTS);
  insertTree(
    points,
    {
      name: 'Signal',
      children: [
        { name: 'Signal_ID', attributes: { signal_ID_Physical: id, location: String(location) } },
        ...draft.functions.map((value) => ({ name: 'SignalFunction', text: value })),
        ...(signalName
          ? [
              {
                name: 'SignalPhysicalCharacteristics',
                attributes: { visualIdentifier: signalName },
              },
            ]
          : []),
      ],
    },
    firstAfter(
      points,
      'Signal',
      (signal) => Number(firstChild(signal, 'Signal_ID')?.getAttribute('location') ?? NaN),
      location,
      AFTER_SIGNALS,
    ),
  );
  return id;
}

/** The first sibling of the same name at a greater location, or else the first later sibling. */
function firstAfter(
  parent: Element,
  name: string,
  locationOf: (sibling: Element) => number,
  location: number,
  later: readonly string[],
): Element | undefined {
  return children(parent).find(
    (child) =>
      (child.localName === name && locationOf(child) > location) || later.includes(child.localName),
  );
}

function ensureChild(parent: Element, name: string, later: readonly string[]): Element {
  return firstChild(parent, name) ?? insertChild(parent, name, later);
}

function timingPointLocation(timingPoint: Element): number {
  return Number(timingPoint.getAttribute('location') ?? NaN);
}

function uniqueId(
  generate: (random: () => number) => string,
  random: () => number,
  used: readonly (string | null | undefined)[],
): string {
  let id = generate(random);
  while (used.includes(id)) {
    id = generate(random);
  }
  return id;
}

/** Every location code in one SegmentProfile, with the name of what uses it. */
function locationCodes(segmentProfile: Element): (LocationCode & { readonly usedBy: string })[] {
  return [
    ...tafTapLocations(segmentProfile).map((area) => {
      const ident = firstChild(area, 'TAF_TAP_LocationIdent');
      const code = readLocationCode(ident);
      return {
        ...code,
        usedBy:
          childText(ident, 'teltsi_PrimaryLocationName') ??
          `${code.countryCode} ${code.primaryLocationCode}`,
      };
    }),
    ...timingPoints(segmentProfile).map((timingPoint) => ({
      ...readLocationCode(firstChild(timingPoint, 'TAF_TAP_LocationReference')),
      usedBy: timingPoint.getAttribute('TP_ID') ?? '',
    })),
  ];
}
