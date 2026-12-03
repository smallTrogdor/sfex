import { compareJourneyOrder, type JourneyRow } from '../domain';
import type { JourneyFiles } from './journey-files';
import {
  children,
  childText,
  firstChild,
  lookUpJourney,
  type SegmentNodes,
  type ServicePointNodes,
} from './sfera-xml-lookup';

/** The Service Point and Signal rows of the Journey, in journey order. */
export function projectJourney(files: JourneyFiles): readonly JourneyRow[] {
  const rows = lookUpJourney(files)
    .flatMap((segment) => [
      ...segment.servicePoints.map((nodes) => servicePointRow(segment, nodes)),
      ...segment.signals.map((signal) => signalRow(segment, signal)),
    ])
    .sort(compareJourneyOrder);
  const usedKeys = new Set<string>();
  return rows.map((row) => ({ ...row, key: uniqueKey(row.key, usedKeys) }));
}

function servicePointRow(
  { segmentIndex, segmentProfile, points }: SegmentNodes,
  { constraint, timingPoint, tafTapLocation }: ServicePointNodes,
): JourneyRow {
  const timingPointId = timingPoint.getAttribute('TP_ID') ?? '';
  const ident = firstChild(tafTapLocation, 'TAF_TAP_LocationIdent');
  return {
    kind: 'servicePoint',
    key: `tp:${timingPointId}`,
    segmentIndex,
    segmentProfileId: segmentProfile.getAttribute('SP_ID') ?? '',
    location: numberAttribute(timingPoint, 'location'),
    documentOrder: points.indexOf(timingPoint),
    timingPointId,
    name: childText(ident, 'teltsi_PrimaryLocationName'),
    abbreviation: tafTapLocation?.getAttribute('TAF_TAP_location_abbreviation') ?? undefined,
    countryCode: childText(ident, 'teltsi_CountryCodeISO'),
    primaryLocationCode: childText(ident, 'teltsi_LocationPrimaryCode'),
    stopSkipPass: constraint.getAttribute('TP_StopSkipPass') ?? undefined,
  };
}

function signalRow(
  { segmentIndex, segmentProfile, points }: SegmentNodes,
  signal: Element,
): JourneyRow {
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

/** A missing or invalid number reads as 0, so the row still shows. Lint reports the content. */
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
