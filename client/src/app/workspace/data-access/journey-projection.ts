import {
  compareJourneyOrder,
  type JourneyRow,
  type ServicePointRow,
  type SignalRow,
} from '../domain';
import type { JourneyFiles } from './journey-files';
import {
  children,
  childText,
  firstChild,
  lookUpJourney,
  type SegmentNodes,
  type ServicePointNodes,
} from './sfera-xml-lookup';

/** A row with the nodes it was read from. Edits change these nodes. */
export type IndexedRow =
  | {
      readonly row: ServicePointRow;
      readonly segment: SegmentNodes;
      readonly nodes: ServicePointNodes;
    }
  | { readonly row: SignalRow; readonly segment: SegmentNodes; readonly signal: Element };

/** The Service Point and Signal rows of the Journey, in journey order. */
export function projectJourney(files: JourneyFiles): readonly JourneyRow[] {
  return indexJourney(files).map((entry) => entry.row);
}

/** Every row with its nodes, in journey order. Keys are unique. */
export function indexJourney(files: JourneyFiles): IndexedRow[] {
  const entries = lookUpJourney(files)
    .flatMap((segment): IndexedRow[] => [
      ...segment.servicePoints.map((nodes) => ({
        row: servicePointRow(segment, nodes),
        segment,
        nodes,
      })),
      ...segment.signals.map((signal) => ({ row: signalRow(segment, signal), segment, signal })),
    ])
    .sort((a, b) => compareJourneyOrder(a.row, b.row));
  const usedKeys = new Set<string>();
  return entries.map(
    (entry) =>
      ({ ...entry, row: { ...entry.row, key: uniqueKey(entry.row.key, usedKeys) } }) as IndexedRow,
  );
}

function servicePointRow(
  { segmentIndex, segmentProfile, points }: SegmentNodes,
  { constraint, timingPoint, tafTapLocation }: ServicePointNodes,
): ServicePointRow {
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

function signalRow(
  { segmentIndex, segmentProfile, points }: SegmentNodes,
  signal: Element,
): SignalRow {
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
