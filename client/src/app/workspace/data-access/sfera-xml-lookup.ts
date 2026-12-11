import type { LocationCode } from '../domain';
import type { JourneyFiles } from './journey-files';

/** The nodes that make up one Service Point. Edits change these nodes together. */
export interface ServicePointNodes {
  readonly constraint: Element;
  readonly timingPoint: Element;
  /** Missing when no SegmentProfile of the Journey defines the referenced location. */
  readonly tafTapLocation?: Element;
}

/** A SegmentProfileReference whose SegmentProfile was uploaded. */
export interface SegmentNodes {
  /** Position of the reference among all SegmentProfileReferences, matched or not. */
  readonly segmentIndex: number;
  readonly reference: Element;
  readonly segmentProfile: Element;
  /** The children of `SP_Points`, in document order. */
  readonly points: readonly Element[];
  readonly servicePoints: readonly ServicePointNodes[];
  readonly signals: readonly Element[];
}

/** Finds the nodes of the Journey's JourneyPoints. Returns nodes, never JourneyPoints. */
export function lookUpJourney(files: JourneyFiles): SegmentNodes[] {
  if (!files.journeyProfile) {
    return [];
  }
  const segmentProfiles = files.segmentProfiles.map((document) => document.xml.documentElement);
  // SPIKE option 3: look each node up in a map built once, instead of searching every time.
  // Each map keeps the first match in upload order, as the searches did.
  const profilesById = firstBy(segmentProfiles, segmentProfileKey);
  const locationsByCode = firstBy(
    segmentProfiles.flatMap((profile) =>
      children(firstChild(profile, 'SP_Areas'), 'TAF_TAP_Location'),
    ),
    (location) => locationCode(firstChild(location, 'TAF_TAP_LocationIdent')),
  );
  const segments: SegmentNodes[] = [];
  children(files.journeyProfile.xml.documentElement, 'SegmentProfileReference').forEach(
    (reference, segmentIndex) => {
      const segmentProfile = profilesById.get(segmentProfileKey(reference));
      if (!segmentProfile) {
        return;
      }
      const points = children(firstChild(segmentProfile, 'SP_Points'));
      // A TimingPoint without TP_ID matches a constraint without one, as the search did.
      const timingPointsById = firstBy(
        points.filter((point) => point.localName === 'TimingPoint'),
        (point) => point.getAttribute('TP_ID'),
      );
      const servicePoints = children(reference, 'TimingPointConstraints').flatMap((constraint) => {
        const timingPoint = timingPointsById.get(constrainedTimingPointId(constraint));
        if (!timingPoint) {
          return [];
        }
        const code = locationCode(firstChild(timingPoint, 'TAF_TAP_LocationReference'));
        return [
          {
            constraint,
            timingPoint,
            tafTapLocation: code === undefined ? undefined : locationsByCode.get(code),
          },
        ];
      });
      const signals = points.filter((point) => point.localName === 'Signal');
      segments.push({ segmentIndex, reference, segmentProfile, points, servicePoints, signals });
    },
  );
  return segments;
}

/** The SP_Length of each SegmentProfile by segment index, leaving out an invalid SP_Length. */
export function segmentLengths(segments: readonly SegmentNodes[]): Map<number, number> {
  return new Map(
    segments
      .map(({ segmentIndex, segmentProfile }): [number, number] => [
        segmentIndex,
        Number(segmentProfile.getAttribute('SP_Length') ?? NaN),
      ])
      .filter(([, length]) => Number.isFinite(length)),
  );
}

/** Every child of `SP_Points` with the given name, across the Journey's SegmentProfiles. */
export function allPoints(files: JourneyFiles, name: string): Element[] {
  return files.segmentProfiles.flatMap((document) =>
    children(firstChild(document.xml.documentElement, 'SP_Points'), name),
  );
}

/** The location code of a TAF_TAP_LocationIdent or TAF_TAP_LocationReference. Blank parts read as ''. */
export function readLocationCode(element: Element | undefined): LocationCode {
  return {
    countryCode: childText(element, 'teltsi_CountryCodeISO') ?? '',
    primaryLocationCode: childText(element, 'teltsi_LocationPrimaryCode') ?? '',
  };
}

export function children(parent: Element | undefined, name?: string): Element[] {
  return parent
    ? Array.from(parent.children).filter((child) => name === undefined || child.localName === name)
    : [];
}

export function firstChild(parent: Element | undefined, name: string): Element | undefined {
  return children(parent, name)[0];
}

export function childText(parent: Element | undefined, name: string): string | undefined {
  return firstChild(parent, name)?.textContent?.trim() || undefined;
}

export function sameSegmentProfile(reference: Element, profile: Element): boolean {
  return ['SP_ID', 'SP_VersionMajor', 'SP_VersionMinor'].every(
    (name) => reference.getAttribute(name) === profile.getAttribute(name),
  );
}

/** The TP_ID that a TimingPointConstraints element references. */
export function constrainedTimingPointId(constraint: Element): string | null {
  const reference = firstChild(firstChild(constraint, 'TimingPointReference'), 'TP_ID_Reference');
  return reference?.getAttribute('TP_ID') ?? null;
}

/** The SegmentProfile identity that `sameSegmentProfile` compares, as one map key. */
function segmentProfileKey(element: Element): string {
  return JSON.stringify(
    ['SP_ID', 'SP_VersionMajor', 'SP_VersionMinor'].map((name) => element.getAttribute(name)),
  );
}

/** The first element for each key, in the given order. An undefined key is left out. */
function firstBy<K>(elements: readonly Element[], key: (element: Element) => K | undefined) {
  const map = new Map<K, Element>();
  for (const element of elements) {
    const value = key(element);
    if (value !== undefined && !map.has(value)) {
      map.set(value, element);
    }
  }
  return map;
}

/** The country code and primary location code of an ident or reference as one string. */
export function locationCode(element: Element | undefined): string | undefined {
  const countryCode = childText(element, 'teltsi_CountryCodeISO');
  const primaryLocationCode = childText(element, 'teltsi_LocationPrimaryCode');
  return countryCode && primaryLocationCode ? `${countryCode}|${primaryLocationCode}` : undefined;
}
