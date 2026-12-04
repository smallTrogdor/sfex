import type { JourneyRow, ServicePointRow } from './journey-rows';

/**
 * The other Service Points that refer to the same TAF_TAP_Location as the given one. An edit of
 * the name, abbreviation or location code changes them too.
 */
export function sharingLocationCode(
  rows: readonly JourneyRow[],
  servicePoint: ServicePointRow,
): ServicePointRow[] {
  const { countryCode, primaryLocationCode } = servicePoint;
  if (!countryCode || !primaryLocationCode) {
    return [];
  }
  return rows.filter(
    (row): row is ServicePointRow =>
      row.kind === 'servicePoint' &&
      row.key !== servicePoint.key &&
      row.countryCode === countryCode &&
      row.primaryLocationCode === primaryLocationCode,
  );
}
