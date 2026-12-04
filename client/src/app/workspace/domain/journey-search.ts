import type { JourneyRow } from './journey-rows';

/**
 * Matches a Service Point by name, abbreviation, primary location code or TP_ID, and a Signal by
 * its Signal name. Ignores case and surrounding blanks. A blank query matches nothing.
 */
export function matchesSearch(row: JourneyRow, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return false;
  }
  const haystack =
    row.kind === 'servicePoint'
      ? [row.name, row.abbreviation, row.primaryLocationCode, row.timingPointId]
      : [row.signalName];
  return haystack.some((value) => value?.toLowerCase().includes(needle));
}
