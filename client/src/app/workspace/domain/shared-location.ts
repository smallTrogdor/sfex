import type { JourneyPoint, ServicePoint } from './journey-points';

/**
 * The other Service Points that refer to the same TAF_TAP_Location as the given one. An edit of
 * the name, abbreviation or location code changes them too.
 */
export function sharingLocationCode(
  journeyPoints: readonly JourneyPoint[],
  servicePoint: ServicePoint,
): ServicePoint[] {
  const { countryCode, primaryLocationCode } = servicePoint;
  if (!countryCode || !primaryLocationCode) {
    return [];
  }
  return journeyPoints.filter(
    (point): point is ServicePoint =>
      point.kind === 'servicePoint' &&
      point.key !== servicePoint.key &&
      point.countryCode === countryCode &&
      point.primaryLocationCode === primaryLocationCode,
  );
}
