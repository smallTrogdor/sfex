// PROTOTYPE (prototype/add-flow-main): adds a Service Point or Signal at a gap of the Journey view.

import {
  completeLocationCode,
  generateSignalId,
  generateTimingPointId,
  NEW_SERVICE_POINT_COUNTRY,
  nextPrimaryLocationCode,
  placeDrop,
  type DropTarget,
  type JourneyPointDraft,
  type LocationCodeRefusal,
} from '../domain';
import type { JourneyFiles } from './journey-files';
import type { IndexedRow } from './journey-projection';
import { children, childText, firstChild, type SegmentNodes } from './sfera-xml-lookup';
import { insertTree, type XmlTree } from './xml-edit';

export type AddRefusal = LocationCodeRefusal | { readonly reason: 'noPlace' };

export type AddResult =
  | { readonly ok: true; readonly key: string }
  | { readonly ok: false; readonly refusal: AddRefusal };

/** Where a JourneyPoint added at the gap lands. Gap n sits above row n of the Journey view. */
export function placeAtGap(
  entries: readonly IndexedRow[],
  gap: number,
): { readonly target: DropTarget; readonly segment: SegmentNodes } | undefined {
  const segmentLengths = new Map(
    entries
      .map(({ segment }): [number, number] => [
        segment.segmentIndex,
        Number(segment.segmentProfile.getAttribute('SP_Length') ?? NaN),
      ])
      .filter(([, length]) => Number.isFinite(length)),
  );
  const target = placeDrop(entries[gap - 1]?.row, entries[gap]?.row, segmentLengths);
  const segment = entries.find(
    (entry) => entry.segment.segmentIndex === target?.segmentIndex,
  )?.segment;
  return target && segment ? { target, segment } : undefined;
}

/** The lowest CH primary location code that no TAF_TAP_Location or TimingPoint uses. */
export function suggestPrimaryLocationCode(files: JourneyFiles): string {
  const used = new Set(
    usedCodes(files)
      .filter((code) => code.countryCode === NEW_SERVICE_POINT_COUNTRY)
      .map((code) => code.primaryLocationCode),
  );
  return nextPrimaryLocationCode(used);
}

/**
 * Adds the drafted JourneyPoint at the gap. A Service Point gets a TimingPoint and a TAF_TAP_Location
 * in the SegmentProfile, and a TimingPointConstraints in the JourneyProfile, in one step.
 */
export function addJourneyPoint(
  draft: JourneyPointDraft,
  files: JourneyFiles,
  entries: readonly IndexedRow[],
  gap: number,
  random: () => number,
): AddResult {
  const place = placeAtGap(entries, gap);
  if (!place) {
    return { ok: false, refusal: { reason: 'noPlace' } };
  }
  return draft.kind === 'servicePoint'
    ? addServicePoint(draft, files, place.segment, place.target.location, random)
    : addSignal(draft, files, place.segment, place.target.location, random);
}

function addServicePoint(
  draft: Extract<JourneyPointDraft, { kind: 'servicePoint' }>,
  files: JourneyFiles,
  segment: SegmentNodes,
  location: number,
  random: () => number,
): AddResult {
  const code = completeLocationCode(draft);
  if (!code) {
    return { ok: false, refusal: { reason: 'locationCodeIncomplete' } };
  }
  const user = usedCodes(files).find(
    (used) =>
      used.countryCode === code.countryCode &&
      used.primaryLocationCode === code.primaryLocationCode,
  );
  if (user) {
    return { ok: false, refusal: { reason: 'locationCodeInUse', usedBy: user.usedBy } };
  }
  const usedIds = new Set(
    segmentProfiles(files)
      .flatMap((profile) => children(firstChild(profile, 'SP_Points'), 'TimingPoint'))
      .map((timingPoint) => timingPoint.getAttribute('TP_ID')),
  );
  let id = generateTimingPointId(random);
  while (usedIds.has(id)) {
    id = generateTimingPointId(random);
  }
  const at = String(location);
  const codeElements: XmlTree[] = [
    { name: 'teltsi_CountryCodeISO', text: code.countryCode },
    { name: 'teltsi_LocationPrimaryCode', text: code.primaryLocationCode },
  ];

  const points = ensureChild(segment.segmentProfile, 'SP_Points', [
    'SP_Areas',
    'SP_Characteristics',
    'SP_ContextInformation',
    'SP_NextSP',
  ]);
  insertTree(
    points,
    {
      name: 'TimingPoint',
      attributes: { TP_ID: id, location: at },
      children: [{ name: 'TAF_TAP_LocationReference', children: codeElements }],
    },
    nextSibling(points, 'TimingPoint', 'location', location, [
      'Signal',
      'BaliseGroup',
      'VirtualBalise',
      'UnprotectedLevelCrossingStop',
      'NetworkSpecificPoint',
    ]),
  );

  const areas = ensureChild(segment.segmentProfile, 'SP_Areas', [
    'SP_Characteristics',
    'SP_ContextInformation',
    'SP_NextSP',
  ]);
  const abbreviation = draft.abbreviation.trim();
  const name = draft.name.trim();
  insertTree(
    areas,
    {
      name: 'TAF_TAP_Location',
      attributes: {
        startEndQualifier: 'StartsEnds',
        startLocation: at,
        endLocation: at,
        ...(abbreviation ? { TAF_TAP_location_abbreviation: abbreviation } : {}),
      },
      children: [
        {
          name: 'TAF_TAP_LocationIdent',
          children: [
            ...codeElements,
            ...(name ? [{ name: 'teltsi_PrimaryLocationName', text: name }] : []),
          ],
        },
      ],
    },
    nextSibling(areas, 'TAF_TAP_Location', 'startLocation', location, [
      'GuardRails',
      'BatteryChargingArea',
      'NoAdvicePresentedToDriver',
      'NetworkSpecificArea',
    ]),
  );

  // Constraints follow the order of their TimingPoints.
  const timingPointLocation = (constraint: Element) => {
    const reference = firstChild(firstChild(constraint, 'TimingPointReference'), 'TP_ID_Reference');
    const timingPoint = children(points, 'TimingPoint').find(
      (candidate) => candidate.getAttribute('TP_ID') === reference?.getAttribute('TP_ID'),
    );
    return Number(timingPoint?.getAttribute('location') ?? NaN);
  };
  const laterInReference = [
    'TemporaryConstraints',
    'TemporarySignalConstraints',
    'TrainCharacteristicsRef',
    'ChangeReason',
    'JP_ContextInformation',
  ];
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
    children(segment.reference).find(
      (child) =>
        (child.localName === 'TimingPointConstraints' && timingPointLocation(child) > location) ||
        laterInReference.includes(child.localName),
    ),
  );
  return { ok: true, key: `tp:${id}` };
}

function addSignal(
  draft: Extract<JourneyPointDraft, { kind: 'signal' }>,
  files: JourneyFiles,
  segment: SegmentNodes,
  location: number,
  random: () => number,
): AddResult {
  const usedIds = new Set(
    segmentProfiles(files)
      .flatMap((profile) => children(firstChild(profile, 'SP_Points'), 'Signal'))
      .map((signal) => firstChild(signal, 'Signal_ID')?.getAttribute('signal_ID_Physical')),
  );
  let id = generateSignalId(random);
  while (usedIds.has(id)) {
    id = generateSignalId(random);
  }
  const points = ensureChild(segment.segmentProfile, 'SP_Points', [
    'SP_Areas',
    'SP_Characteristics',
    'SP_ContextInformation',
    'SP_NextSP',
  ]);
  const signalName = draft.signalName.trim();
  const signalLocation = (signal: Element) =>
    Number(firstChild(signal, 'Signal_ID')?.getAttribute('location') ?? NaN);
  insertTree(
    points,
    {
      name: 'Signal',
      children: [
        {
          name: 'Signal_ID',
          attributes: { signal_ID_Physical: id, location: String(location) },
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
    children(points).find(
      (child) =>
        (child.localName === 'Signal' && signalLocation(child) > location) ||
        [
          'BaliseGroup',
          'VirtualBalise',
          'UnprotectedLevelCrossingStop',
          'NetworkSpecificPoint',
        ].includes(child.localName),
    ),
  );
  return { ok: true, key: `sig:${id}` };
}

/** The first sibling of the same name with a greater location, or the first later sibling. */
function nextSibling(
  parent: Element,
  name: string,
  attribute: string,
  location: number,
  later: readonly string[],
): Element | undefined {
  return children(parent).find(
    (child) =>
      (child.localName === name && Number(child.getAttribute(attribute) ?? NaN) > location) ||
      later.includes(child.localName),
  );
}

function ensureChild(parent: Element, name: string, later: readonly string[]): Element {
  return (
    firstChild(parent, name) ??
    insertTree(
      parent,
      { name },
      children(parent).find((child) => later.includes(child.localName)),
    )
  );
}

function segmentProfiles(files: JourneyFiles): Element[] {
  return files.segmentProfiles.map((document) => document.xml.documentElement);
}

/** Every location code in the Journey, with what uses it. */
function usedCodes(
  files: JourneyFiles,
): { countryCode: string; primaryLocationCode: string; usedBy: string }[] {
  const read = (element: Element | undefined, usedBy: string) => ({
    countryCode: childText(element, 'teltsi_CountryCodeISO') ?? '',
    primaryLocationCode: childText(element, 'teltsi_LocationPrimaryCode') ?? '',
    usedBy,
  });
  return segmentProfiles(files).flatMap((profile) => [
    ...children(firstChild(profile, 'SP_Areas'), 'TAF_TAP_Location').map((location) => {
      const ident = firstChild(location, 'TAF_TAP_LocationIdent');
      return read(ident, childText(ident, 'teltsi_PrimaryLocationName') ?? 'a TAF_TAP_Location');
    }),
    ...children(firstChild(profile, 'SP_Points'), 'TimingPoint').map((timingPoint) =>
      read(
        firstChild(timingPoint, 'TAF_TAP_LocationReference'),
        timingPoint.getAttribute('TP_ID') ?? '',
      ),
    ),
  ]);
}
