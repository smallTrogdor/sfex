import type { JourneyPoint } from './journey-points';

/**
 * Matches a Service Point by name, abbreviation, primary location code or TP_ID, and a Signal by
 * its Signal name. Ignores case and surrounding blanks. A blank query matches nothing.
 */
export function matchesSearch(point: JourneyPoint, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return false;
  }
  const haystack =
    point.kind === 'servicePoint'
      ? [point.name, point.abbreviation, point.primaryLocationCode, point.timingPointId]
      : [point.signalName];
  return haystack.some((value) => value?.toLowerCase().includes(needle));
}
