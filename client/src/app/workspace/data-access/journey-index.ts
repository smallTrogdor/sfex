// PROTOTYPE (prototype/xml-projection): finds the elements that the projections and edits join.

import type { SferaDocument } from './sfera-documents';
import { childElements, firstChild, childText } from './sfera-xml';

export interface IndexedSegment {
  readonly segmentIndex: number;
  readonly reference: Element;
  readonly profile: Element;
}

export interface JourneyIndex {
  readonly journeyProfile: Element;
  /** Only references whose SegmentProfile was imported. */
  readonly segments: readonly IndexedSegment[];
  readonly notices: readonly string[];
}

export function indexJourney(documents: readonly SferaDocument[]): JourneyIndex | undefined {
  const journeyProfiles = documents.filter((document) => document.kind === 'JourneyProfile');
  const first = journeyProfiles[0];
  if (!first) {
    return undefined;
  }
  const notices: string[] = [];
  if (journeyProfiles.length > 1) {
    notices.push(
      `${journeyProfiles.length} JourneyProfiles were imported. Only ${first.fileName} is used.`,
    );
  }
  const profiles = new Map<string, Element>();
  for (const document of documents.filter((d) => d.kind === 'SegmentProfile')) {
    profiles.set(profileKey(document.xml.documentElement), document.xml.documentElement);
  }
  const referenced = new Set<string>();
  const segments: IndexedSegment[] = [];
  const journeyProfile = first.xml.documentElement;
  childElements(journeyProfile, 'SegmentProfileReference').forEach((reference, segmentIndex) => {
    const key = profileKey(reference);
    const profile = profiles.get(key);
    if (profile) {
      referenced.add(key);
      segments.push({ segmentIndex, reference, profile });
    } else {
      notices.push(
        `The JourneyProfile references SegmentProfile ${describe(key)}, which was not imported.`,
      );
    }
  });
  for (const key of profiles.keys()) {
    if (!referenced.has(key)) {
      notices.push(
        `SegmentProfile ${describe(key)} was imported but the JourneyProfile does not reference it.`,
      );
    }
  }
  return { journeyProfile, segments, notices };
}

export function segmentProfileId(profile: Element): string {
  return profile.getAttribute('SP_ID') ?? '';
}

export function timingPoints(profile: Element): Element[] {
  const points = firstChild(profile, 'SP_Points');
  return points ? childElements(points, 'TimingPoint') : [];
}

export function signals(profile: Element): Element[] {
  const points = firstChild(profile, 'SP_Points');
  return points ? childElements(points, 'Signal') : [];
}

export function constraints(reference: Element): Element[] {
  return childElements(reference, 'TimingPointConstraints');
}

export function constrainedTimingPointId(constraint: Element): string | undefined {
  const reference = firstChild(firstChild(constraint, 'TimingPointReference'), 'TP_ID_Reference');
  return reference?.getAttribute('TP_ID') ?? undefined;
}

export interface LocationCode {
  readonly countryCode: string;
  readonly primaryCode: string;
}

export function locationCodeKey(code: LocationCode): string {
  return `${code.countryCode}|${code.primaryCode}`;
}

/** The code a TimingPoint uses to refer to its TAF_TAP_Location. */
export function referencedLocationCode(timingPoint: Element): LocationCode | undefined {
  return readLocationCode(firstChild(timingPoint, 'TAF_TAP_LocationReference'));
}

/** All TAF_TAP_Locations of the journey by location code, across every SegmentProfile. */
export function tafTapLocations(segments: readonly IndexedSegment[]): Map<string, Element> {
  const result = new Map<string, Element>();
  for (const { profile } of segments) {
    const areas = firstChild(profile, 'SP_Areas');
    for (const location of areas ? childElements(areas, 'TAF_TAP_Location') : []) {
      const code = readLocationCode(firstChild(location, 'TAF_TAP_LocationIdent'));
      if (code && !result.has(locationCodeKey(code))) {
        result.set(locationCodeKey(code), location);
      }
    }
  }
  return result;
}

function readLocationCode(element: Element | undefined): LocationCode | undefined {
  const countryCode = childText(element, 'teltsi_CountryCodeISO');
  const primaryCode = childText(element, 'teltsi_LocationPrimaryCode');
  return countryCode && primaryCode ? { countryCode, primaryCode } : undefined;
}

function profileKey(element: Element): string {
  return ['SP_ID', 'SP_VersionMajor', 'SP_VersionMinor']
    .map((name) => element.getAttribute(name) ?? '')
    .join('|');
}

function describe(key: string): string {
  const [id, major, minor] = key.split('|');
  return `${id} ${major}.${minor}`;
}
