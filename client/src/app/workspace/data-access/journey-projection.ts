import {
  compareJourneyOrder,
  type JourneyPoint,
  type RangeBoundary,
  type ServicePoint,
  type Signal,
} from '../domain';
import type { JourneyFiles } from './journey-files';
import { readStopType } from './journey-stop-type';
import { readTimes } from './journey-times';
import {
  children,
  childText,
  firstChild,
  lookUpJourney,
  readNumber,
  referencePointKilometre,
  referencePointsAt,
  sameSegmentProfile,
  type SegmentNodes,
  type ServicePointNodes,
} from './sfera-xml-lookup';

/** A JourneyPoint with the nodes it was read from. Edits change these nodes. */
export type IndexedJourneyPoint =
  | {
      readonly point: ServicePoint;
      readonly segment: SegmentNodes;
      readonly nodes: ServicePointNodes;
    }
  | { readonly point: Signal; readonly segment: SegmentNodes; readonly signal: Element };

/** The Service Points and Signals of the Journey, in journey order. */
export function projectJourney(files: JourneyFiles): readonly JourneyPoint[] {
  return indexJourney(files).map((entry) => entry.point);
}

/** Every JourneyPoint with its nodes, in Journey order. Keys are unique per SegmentProfile. */
export function indexJourney(files: JourneyFiles): IndexedJourneyPoint[] {
  return lookUpJourney(files)
    .flatMap((segment): IndexedJourneyPoint[] => [
      ...segment.servicePoints.map((nodes) => ({
        point: readServicePoint(segment, nodes),
        segment,
        nodes,
      })),
      ...segment.signals.map((signal) => ({ point: readSignal(segment, signal), segment, signal })),
    ])
    .sort((a, b) => compareJourneyOrder(a.point, b.point));
}

/** The key of the Service Point Row: the SP_ID and the TP_ID, which is unique per SegmentProfile. */
export function servicePointKey(segmentProfileId: string, timingPointId: string): string {
  return `tp:${segmentProfileId}/${timingPointId}`;
}

/** The key of the Signal Row: the SP_ID and the physical signal id. */
export function signalKey(segmentProfileId: string, physicalSignalId: string): string {
  return `sig:${segmentProfileId}/${physicalSignalId}`;
}

/** The Segment boundary of every SegmentProfileReference, in JourneyProfile order. */
export function readSegmentViewBoundaries(files: JourneyFiles): readonly RangeBoundary[] {
  const segmentProfiles = files.segmentProfiles.map((document) => document.xml.documentElement);
  return children(files.journeyProfile?.xml.documentElement, 'SegmentProfileReference').map(
    (reference, segmentIndex) => {
      const segmentProfile = segmentProfiles.find((profile) =>
        sameSegmentProfile(reference, profile),
      );
      return {
        segmentIndex,
        segmentProfileId: reference.getAttribute('SP_ID') ?? '',
        name: segmentProfile?.getAttribute('SP_Name') ?? undefined,
        length: segmentProfile?.getAttribute('SP_Length') ?? undefined,
        resolved: segmentProfile !== undefined,
      };
    },
  );
}

function readServicePoint(
  { segmentIndex, segmentProfile, points }: SegmentNodes,
  { constraint, timingPoint, tafTapLocation }: ServicePointNodes,
): ServicePoint {
  const timingPointId = timingPoint.getAttribute('TP_ID') ?? '';
  const segmentProfileId = segmentProfile.getAttribute('SP_ID') ?? '';
  const reference = firstChild(timingPoint, 'TAF_TAP_LocationReference');
  const ident = firstChild(tafTapLocation, 'TAF_TAP_LocationIdent');
  return {
    kind: 'servicePoint',
    key: servicePointKey(segmentProfileId, timingPointId),
    segmentIndex,
    segmentProfileId,
    location: numberAttribute(timingPoint, 'location'),
    kilometreReferences: kilometreReferences(
      segmentProfile,
      readNumber(timingPoint.getAttribute('location')),
    ),
    documentOrder: points.indexOf(timingPoint),
    timingPointId,
    tafTapLocationFound: tafTapLocation !== undefined,
    name: childText(ident, 'teltsi_PrimaryLocationName'),
    abbreviation: tafTapLocation?.getAttribute('TAF_TAP_location_abbreviation') ?? undefined,
    countryCode: childText(reference, 'teltsi_CountryCodeISO'),
    primaryLocationCode: childText(reference, 'teltsi_LocationPrimaryCode'),
    stopSkipPass: constraint.getAttribute('TP_StopSkipPass') ?? undefined,
    times: readTimes(constraint),
    stopType: readStopType(constraint),
  };
}

function readSignal(
  { segmentIndex, segmentProfile, points }: SegmentNodes,
  signal: Element,
): Signal {
  const id = firstChild(signal, 'Signal_ID');
  const segmentProfileId = segmentProfile.getAttribute('SP_ID') ?? '';
  const documentOrder = points.indexOf(signal);
  return {
    kind: 'signal',
    // A Signal without a physical signal id, which lint reports, is keyed by its position instead.
    key: signalKey(segmentProfileId, id?.getAttribute('signal_ID_Physical') ?? `#${documentOrder}`),
    segmentIndex,
    segmentProfileId,
    location: numberAttribute(id, 'location'),
    kilometreReferences: kilometreReferences(
      segmentProfile,
      readNumber(id?.getAttribute('location')),
    ),
    documentOrder,
    signalName:
      firstChild(signal, 'SignalPhysicalCharacteristics')?.getAttribute('visualIdentifier') ??
      undefined,
    functions: children(signal, 'SignalFunction').map(
      (element) => element.textContent?.trim() ?? '',
    ),
  };
}

/** A missing or invalid number reads as 0, so the JourneyPoint still shows. Lint reports it. */
function numberAttribute(element: Element | undefined, name: string): number {
  const value = Number(element?.getAttribute(name));
  return Number.isFinite(value) ? value : 0;
}

/** The `kmRef` of every reference point at exactly the location, in document order. */
function kilometreReferences(segmentProfile: Element, location: number): number[] {
  return referencePointsAt(segmentProfile, location)
    .map(referencePointKilometre)
    .filter(Number.isFinite);
}
