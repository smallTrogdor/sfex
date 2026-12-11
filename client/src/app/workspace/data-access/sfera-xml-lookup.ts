import { sameVersion, type LocationCode } from '../domain';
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
  const segments: SegmentNodes[] = [];
  children(files.journeyProfile.xml.documentElement, 'SegmentProfileReference').forEach(
    (reference, segmentIndex) => {
      const segmentProfile = segmentProfiles.find((profile) =>
        sameSegmentProfile(reference, profile),
      );
      if (!segmentProfile) {
        return;
      }
      const points = children(firstChild(segmentProfile, 'SP_Points'));
      const timingPoints = points.filter((point) => point.localName === 'TimingPoint');
      const servicePoints = children(reference, 'TimingPointConstraints').flatMap((constraint) => {
        const id = constrainedTimingPointId(constraint);
        const timingPoint = timingPoints.find((point) => point.getAttribute('TP_ID') === id);
        if (!timingPoint) {
          return [];
        }
        return [
          {
            constraint,
            timingPoint,
            tafTapLocation: findTafTapLocation(timingPoint, segmentProfiles),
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
  return (
    reference.getAttribute('SP_ID') === profile.getAttribute('SP_ID') &&
    ['SP_VersionMajor', 'SP_VersionMinor'].every((name) =>
      sameVersion(reference.getAttribute(name), profile.getAttribute(name)),
    )
  );
}

/** The TP_ID that a TimingPointConstraints element references. */
export function constrainedTimingPointId(constraint: Element): string | null {
  const reference = firstChild(firstChild(constraint, 'TimingPointReference'), 'TP_ID_Reference');
  return reference?.getAttribute('TP_ID') ?? null;
}

/** Looks in every SegmentProfile of the Journey, not only the TimingPoint's own. */
function findTafTapLocation(
  timingPoint: Element,
  segmentProfiles: readonly Element[],
): Element | undefined {
  const code = locationCode(firstChild(timingPoint, 'TAF_TAP_LocationReference'));
  if (!code) {
    return undefined;
  }
  return segmentProfiles
    .flatMap((profile) => children(firstChild(profile, 'SP_Areas'), 'TAF_TAP_Location'))
    .find((location) => locationCode(firstChild(location, 'TAF_TAP_LocationIdent')) === code);
}

/** The country code and primary location code of an ident or reference as one string. */
export function locationCode(element: Element | undefined): string | undefined {
  const countryCode = childText(element, 'teltsi_CountryCodeISO');
  const primaryLocationCode = childText(element, 'teltsi_LocationPrimaryCode');
  return countryCode && primaryLocationCode ? `${countryCode}|${primaryLocationCode}` : undefined;
}
