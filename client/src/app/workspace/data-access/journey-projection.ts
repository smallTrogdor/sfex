import {
  compareJourneyOrder,
  type JourneyPoint,
  type JourneySegmentProfileReference,
  type ServicePoint,
  type Signal,
} from '../domain';
import type { JourneyFiles } from './journey-files';
import {
  children,
  childText,
  firstChild,
  lookUpJourney,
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

/** One entry per SegmentProfileReference of the JourneyProfile, in JourneyProfile order. */
export function projectSegmentProfiles(
  files: JourneyFiles,
): readonly JourneySegmentProfileReference[] {
  if (!files.journeyProfile) {
    return [];
  }
  return children(files.journeyProfile.xml.documentElement, 'SegmentProfileReference').map(
    (reference, segmentIndex): JourneySegmentProfileReference => {
      const segmentProfileId = reference.getAttribute('SP_ID') ?? '';
      const document = files.segmentProfiles.find((candidate) =>
        sameSegmentProfile(reference, candidate.xml.documentElement),
      );
      if (!document) {
        return { segmentIndex, segmentProfileId, resolved: false };
      }
      const profile = document.xml.documentElement;
      const length = profile.hasAttribute('SP_Length')
        ? Number(profile.getAttribute('SP_Length'))
        : NaN;
      return {
        segmentIndex,
        segmentProfileId,
        resolved: true,
        inserted: document.inserted === true,
        name: profile.getAttribute('SP_Name') ?? undefined,
        length: Number.isFinite(length) ? length : undefined,
      };
    },
  );
}

/** Every JourneyPoint with its nodes, in journey order. Keys are unique. */
export function indexJourney(files: JourneyFiles): IndexedJourneyPoint[] {
  const entries = lookUpJourney(files)
    .flatMap((segment): IndexedJourneyPoint[] => [
      ...segment.servicePoints.map((nodes) => ({
        point: readServicePoint(segment, nodes),
        segment,
        nodes,
      })),
      ...segment.signals.map((signal) => ({ point: readSignal(segment, signal), segment, signal })),
    ])
    .sort((a, b) => compareJourneyOrder(a.point, b.point));
  const usedKeys = new Set<string>();
  return entries.map(
    (entry) =>
      ({
        ...entry,
        point: { ...entry.point, key: uniqueKey(entry.point.key, usedKeys) },
      }) as IndexedJourneyPoint,
  );
}

function readServicePoint(
  { segmentIndex, segmentProfile, points }: SegmentNodes,
  { constraint, timingPoint, tafTapLocation }: ServicePointNodes,
): ServicePoint {
  const timingPointId = timingPoint.getAttribute('TP_ID') ?? '';
  const reference = firstChild(timingPoint, 'TAF_TAP_LocationReference');
  const ident = firstChild(tafTapLocation, 'TAF_TAP_LocationIdent');
  return {
    kind: 'servicePoint',
    key: `tp:${timingPointId}`,
    segmentIndex,
    segmentProfileId: segmentProfile.getAttribute('SP_ID') ?? '',
    location: numberAttribute(timingPoint, 'location'),
    documentOrder: points.indexOf(timingPoint),
    timingPointId,
    tafTapLocationFound: tafTapLocation !== undefined,
    name: childText(ident, 'teltsi_PrimaryLocationName'),
    abbreviation: tafTapLocation?.getAttribute('TAF_TAP_location_abbreviation') ?? undefined,
    countryCode: childText(reference, 'teltsi_CountryCodeISO'),
    primaryLocationCode: childText(reference, 'teltsi_LocationPrimaryCode'),
    stopSkipPass: constraint.getAttribute('TP_StopSkipPass') ?? undefined,
  };
}

function readSignal(
  { segmentIndex, segmentProfile, points }: SegmentNodes,
  signal: Element,
): Signal {
  const id = firstChild(signal, 'Signal_ID');
  return {
    kind: 'signal',
    key: `sig:${id?.getAttribute('signal_ID_Physical') ?? ''}`,
    segmentIndex,
    segmentProfileId: segmentProfile.getAttribute('SP_ID') ?? '',
    location: numberAttribute(id, 'location'),
    documentOrder: points.indexOf(signal),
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

/** Gives a repeated key a `#2` suffix, then `#3`, in journey order. */
function uniqueKey(key: string, used: Set<string>): string {
  let candidate = key;
  for (let n = 2; used.has(candidate); n++) {
    candidate = `${key}#${n}`;
  }
  used.add(candidate);
  return candidate;
}
