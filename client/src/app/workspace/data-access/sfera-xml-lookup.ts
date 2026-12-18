import { sameVersion, type LocationCode } from '../domain';
import type { JourneyFiles } from './journey-files';

/** The nodes that make up one ServicePoint. Edits change these nodes together. */
export interface ServicePointNodes {
  readonly constraint: Element;
  readonly timingPoint: Element;
  /** Missing when the TimingPoint's own SegmentProfile has no TAF_TAP_Location with its code. */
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
      const segmentProfile = segmentProfiles.find((candidate) =>
        sameSegmentProfile(reference, candidate),
      );
      if (!segmentProfile) {
        return;
      }
      const points = children(firstChild(segmentProfile, 'SP_Points'));
      const timingPoints = points.filter((point) => point.localName === 'TimingPoint');
      // A second TimingPoint, constraint or Signal with the same id gets no Row. Lint reports it.
      const servicePoints = firstPerId(
        children(reference, 'TimingPointConstraints'),
        constrainedTimingPointId,
      ).flatMap((constraint) => {
        const id = constrainedTimingPointId(constraint);
        const timingPoint = timingPoints.find((point) => point.getAttribute('TP_ID') === id);
        if (!timingPoint) {
          return [];
        }
        return [
          {
            constraint,
            timingPoint,
            tafTapLocation: findTafTapLocation(timingPoint, segmentProfile),
          },
        ];
      });
      const signals = firstPerId(
        points.filter((point) => point.localName === 'Signal'),
        (signal) => firstChild(signal, 'Signal_ID')?.getAttribute('signal_ID_Physical') ?? null,
      );
      segments.push({ segmentIndex, reference, segmentProfile, points, servicePoints, signals });
    },
  );
  return segments;
}

/**
 * Every child of `SP_Points` with the given name, across the SegmentProfiles of the Journey file
 * set.
 */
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

export function sameSegmentProfile(reference: Element, segmentProfile: Element): boolean {
  return (
    reference.getAttribute('SP_ID') === segmentProfile.getAttribute('SP_ID') &&
    ['SP_VersionMajor', 'SP_VersionMinor'].every((name) =>
      sameVersion(reference.getAttribute(name), segmentProfile.getAttribute(name)),
    )
  );
}

/** The first element per id, in document order. Elements without an id all stay. */
function firstPerId(elements: readonly Element[], idOf: (element: Element) => string | null) {
  const seen = new Set<string>();
  return elements.filter((element) => {
    const id = idOf(element);
    if (id === null) {
      return true;
    }
    if (seen.has(id)) {
      return false;
    }
    seen.add(id);
    return true;
  });
}

/** The TP_ID that a TimingPointConstraints element references. */
export function constrainedTimingPointId(constraint: Element): string | null {
  const reference = firstChild(firstChild(constraint, 'TimingPointReference'), 'TP_ID_Reference');
  return reference?.getAttribute('TP_ID') ?? null;
}

/** The TAF_TAP_Location with the TimingPoint's code in the given SegmentProfile, its own. */
function findTafTapLocation(timingPoint: Element, segmentProfile: Element): Element | undefined {
  const code = locationCode(firstChild(timingPoint, 'TAF_TAP_LocationReference'));
  if (!code) {
    return undefined;
  }
  return tafTapLocations(segmentProfile).find(
    (location) => locationCode(firstChild(location, 'TAF_TAP_LocationIdent')) === code,
  );
}

/** The TAF_TAP_Location elements of one SegmentProfile, in document order. */
export function tafTapLocations(segmentProfile: Element): Element[] {
  return children(firstChild(segmentProfile, 'SP_Areas'), 'TAF_TAP_Location');
}

/** The TimingPoint elements of one SegmentProfile, in document order. */
export function timingPoints(segmentProfile: Element): Element[] {
  return children(firstChild(segmentProfile, 'SP_Points'), 'TimingPoint');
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

/** The KilometreReferencePoint elements of one SegmentProfile, in document order. */
export function kilometreReferencePoints(segmentProfile: Element): Element[] {
  return children(firstChild(segmentProfile, 'SP_ContextInformation'), 'KilometreReferencePoint');
}

/** The location of a KilometreReferencePoint, or NaN when the file states none. */
export function referencePointLocation(point: Element): number {
  return readNumber(point.getAttribute('location'));
}

/** The `kmRef` of a KilometreReferencePoint, or NaN when it is missing or not a number. */
export function referencePointKilometre(point: Element): number {
  return readNumber(firstChild(point, 'KM_Reference')?.getAttribute('kmRef'));
}

/**
 * The KilometreReferencePoints at exactly the location, in document order. This is how das_client
 * reads the kilometre of an element. The comparison is numeric.
 */
export function referencePointsAt(segmentProfile: Element, location: number): Element[] {
  return kilometreReferencePoints(segmentProfile).filter(
    (point) => referencePointLocation(point) === location,
  );
}

/** A number the file states, or NaN when the text is missing, blank or not a number. */
export function readNumber(text: string | null | undefined): number {
  return text === null || text === undefined || text.trim() === '' ? NaN : Number(text);
}

/** The country code and primary location code of an ident or reference as one string. */
export function locationCode(element: Element | undefined): string | undefined {
  const countryCode = childText(element, 'teltsi_CountryCodeISO');
  const primaryLocationCode = childText(element, 'teltsi_LocationPrimaryCode');
  return countryCode && primaryLocationCode ? `${countryCode}|${primaryLocationCode}` : undefined;
}
