import {
  completeLocationCode,
  generateSignalId,
  generateTimingPointId,
  NEW_SERVICE_POINT_COUNTRY,
  nextPrimaryLocationCode,
  redistribute,
  type JourneyPointDraft,
  type LocationCode,
  type LocationCodeRefusal,
  type Redistribution,
} from '../domain';
import type { JourneyFiles } from './journey-files';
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
  formatLocation,
  insertionPoint,
  locationFloor,
  segmentLength,
  signalLocation,
  timingPointLocation,
} from './journey-locations';
import { servicePointKey, signalKey, type IndexedJourneyPoint } from './journey-projection';
import {
  allPoints,
  childText,
  firstChild,
  lookUpJourney,
  readLocationCode,
  tafTapLocations,
  timingPoints,
  type SegmentNodes,
} from './sfera-xml-lookup';
import { insertTree, type XmlTree } from './xml-edit';

/** Why an add was refused. `noPlace` means there is no SegmentProfile to add to. */
export type AddRefusal = LocationCodeRefusal | { readonly reason: 'noPlace' };

export type AddResult =
  | { readonly ok: true; readonly key: string }
  | { readonly ok: false; readonly refusal: AddRefusal };

/** Where a JourneyPoint added at a gap lands, and what the Redistribution does to the others. */
export interface AddPlace {
  readonly segment: SegmentNodes;
  /** The JourneyPoints of the SegmentProfile in Journey order, without the new one. */
  readonly others: readonly IndexedJourneyPoint[];
  /** The position of the new JourneyPoint among them. */
  readonly index: number;
  readonly redistribution: Redistribution;
}

/** The location the new JourneyPoint gets. */
export function addedLocation({ index, redistribution }: AddPlace): number {
  return redistribution.locations[index];
}

type ServicePointDraft = Extract<JourneyPointDraft, { kind: 'servicePoint' }>;
type SignalDraft = Extract<JourneyPointDraft, { kind: 'signal' }>;

/**
 * Gap n sits above JourneyPoint n of the Journey view, so the last gap is below the last one. The
 * new JourneyPoint joins the SegmentProfile of the JourneyPoint above the gap, or of the one
 * below it at the top. Without JourneyPoints, only the first SegmentProfile may take it.
 */
export function placeAtGap(
  files: JourneyFiles,
  entries: readonly IndexedJourneyPoint[],
  gap: number,
): AddPlace | undefined {
  const segment = entries[gap - 1]?.segment ?? entries[gap]?.segment ?? lookUpJourney(files)[0];
  if (!segment) {
    return undefined;
  }
  const others = entries.filter((entry) => entry.segment === segment);
  const index = others.filter((entry) => entries.indexOf(entry) < gap).length;
  const redistribution = redistribute(
    others.map((entry) => entry.point.location),
    segmentLength(segment.segmentProfile),
    locationFloor(segment),
    { kind: 'add', index },
  );
  return { segment, others, index, redistribution };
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
  const at = { segment: place.segment, location: addedLocation(place) };
  if (draft.kind === 'signal') {
    applyRedistribution(place.segment, place.others, place.redistribution, place.index);
    return { ok: true, key: signalKey(segmentProfileId, addSignal(draft, files, at, random)) };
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
  applyRedistribution(place.segment, place.others, place.redistribution, place.index);
  return {
    ok: true,
    key: servicePointKey(segmentProfileId, addServicePoint(draft, code, files, at, random)),
  };
}

/** The SegmentProfile and location a new JourneyPoint is inserted at. */
interface InsertAt {
  readonly segment: SegmentNodes;
  readonly location: number;
}

function addServicePoint(
  draft: ServicePointDraft,
  code: LocationCode,
  files: JourneyFiles,
  { segment, location }: InsertAt,
  random: () => number,
): string {
  // A generated id is unique in the whole Journey, although it only has to be per SegmentProfile.
  const id = uniqueId(
    generateTimingPointId,
    random,
    allPoints(files, 'TimingPoint').map((timingPoint) => timingPoint.getAttribute('TP_ID')),
  );
  const at = formatLocation(location);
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
    insertionPoint(points, 'TimingPoint', timingPointLocation, location, AFTER_TIMING_POINTS),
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
    insertionPoint(areas, 'TAF_TAP_Location', areaLocation, location, AFTER_TAF_TAP_LOCATIONS),
  );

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
    insertionPoint(
      segment.reference,
      'TimingPointConstraints',
      constrainedLocationIn(segment.segmentProfile),
      location,
      AFTER_TIMING_POINT_CONSTRAINTS,
    ),
  );
  return id;
}

function addSignal(
  draft: SignalDraft,
  files: JourneyFiles,
  { segment, location }: InsertAt,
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
        {
          name: 'Signal_ID',
          attributes: { signal_ID_Physical: id, location: formatLocation(location) },
        },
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
    insertionPoint(points, 'Signal', signalLocation, location, AFTER_SIGNALS),
  );
  return id;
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
export function locationCodes(
  segmentProfile: Element,
): (LocationCode & { readonly usedBy: string })[] {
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
