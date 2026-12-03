// PROTOTYPE (prototype/xml-projection): reads Service Points and Signals out of the documents.

import { compareRowPositions, type JourneyRow, type SegmentBox } from '../domain';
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
} from './journey-index';
import type { SferaDocument } from './sfera-documents';
import { childElements, childText, firstChild, numberAttribute } from './sfera-xml';

export interface JourneyProjection {
  /** Journey view rows, in journey order. */
  readonly rows: readonly JourneyRow[];
  /** Segment view boxes, in JourneyProfile order. */
  readonly segments: readonly SegmentBox[];
  readonly notices: readonly string[];
}

export const EMPTY_PROJECTION: JourneyProjection = { rows: [], segments: [], notices: [] };

export function projectJourney(documents: readonly SferaDocument[]): JourneyProjection {
  const index = indexJourney(documents);
  if (!index) {
    return documents.length
      ? { ...EMPTY_PROJECTION, notices: ['No JourneyProfile was imported.'] }
      : EMPTY_PROJECTION;
  }
  const locations = tafTapLocations(index.segments);
  const usedKeys = new Set<string>();
  const notices = [...index.notices];
  const segments = index.segments.map((segment) => {
    const rows = [
      ...servicePointRows(segment, locations, usedKeys, notices),
      ...signalRows(segment, usedKeys),
    ].sort(compareRowPositions);
    return {
      segmentIndex: segment.segmentIndex,
      segmentProfileId: segmentProfileId(segment.profile),
      name: segment.profile.getAttribute('SP_Name') ?? undefined,
      length: numberAttribute(segment.profile, 'SP_Length'),
      rows,
    };
  });
  return { rows: segments.flatMap((segment) => segment.rows), segments, notices };
}

/** One row per TimingPointConstraints. A TimingPoint without one is not a Service Point. */
function servicePointRows(
  { segmentIndex, reference, profile }: IndexedSegment,
  locations: Map<string, Element>,
  usedKeys: Set<string>,
  notices: string[],
): JourneyRow[] {
  const points = timingPoints(profile);
  const pointsById = new Map(points.map((point) => [point.getAttribute('TP_ID') ?? '', point]));
  const order = childElements(firstChild(profile, 'SP_Points') ?? profile);
  const rows: JourneyRow[] = [];
  for (const constraint of constraints(reference)) {
    const timingPointId = constrainedTimingPointId(constraint) ?? '';
    const point = pointsById.get(timingPointId);
    if (!point) {
      notices.push(
        `The JourneyProfile constrains TimingPoint ${timingPointId}, which SegmentProfile ${segmentProfileId(profile)} does not contain.`,
      );
      continue;
    }
    const code = referencedLocationCode(point);
    const location = code ? locations.get(locationCodeKey(code)) : undefined;
    const ident = firstChild(location, 'TAF_TAP_LocationIdent');
    rows.push({
      kind: 'servicePoint',
      key: uniqueKey(`tp:${timingPointId}`, usedKeys),
      segmentIndex,
      segmentProfileId: segmentProfileId(profile),
      location: numberAttribute(point, 'location'),
      documentOrder: order.indexOf(point),
      timingPointId,
      name: childText(ident, 'teltsi_PrimaryLocationName'),
      abbreviation: location?.getAttribute('TAF_TAP_location_abbreviation') ?? undefined,
      countryCode: code?.countryCode,
      primaryCode: code?.primaryCode,
      stopSkipPass: constraint.getAttribute('TP_StopSkipPass') ?? undefined,
    });
  }
  return rows;
}

function signalRows(
  { segmentIndex, profile }: IndexedSegment,
  usedKeys: Set<string>,
): JourneyRow[] {
  const order = childElements(firstChild(profile, 'SP_Points') ?? profile);
  return signals(profile).map((signal) => {
    const id = firstChild(signal, 'Signal_ID');
    const physicalId = id?.getAttribute('signal_ID_Physical') ?? '';
    return {
      kind: 'signal',
      key: uniqueKey(`sig:${physicalId}`, usedKeys),
      segmentIndex,
      segmentProfileId: segmentProfileId(profile),
      location: numberAttribute(id, 'location'),
      documentOrder: order.indexOf(signal),
      physicalId,
      functions: childElements(signal, 'SignalFunction').map((f) => f.textContent?.trim() ?? ''),
    };
  });
}

function uniqueKey(key: string, used: Set<string>): string {
  let candidate = key;
  for (let n = 2; used.has(candidate); n++) {
    candidate = `${key}#${n}`;
  }
  used.add(candidate);
  return candidate;
}
