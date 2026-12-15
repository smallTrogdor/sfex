import type { JourneyPoint } from './journey-points';
import { readLocalTime } from './service-point-times';

/**
 * The date a new time of the Service Point starts on, as `YYYY-MM-DD` in the time zone: the date
 * of the nearest Service Point that has a time, this one or an earlier one in Journey order. Its
 * latest time counts, departure before arrival. Undefined when none up to this one has a time.
 */
export function defaultTimeDate(
  journeyPoints: readonly JourneyPoint[],
  key: string,
  timeZone: string,
): string | undefined {
  const index = journeyPoints.findIndex((point) => point.key === key);
  for (const point of journeyPoints.slice(0, index + 1).reverse()) {
    if (point.kind !== 'servicePoint') {
      continue;
    }
    const { departure, plannedDeparture, arrival, plannedArrival } = point.times;
    const date = [departure, plannedDeparture, arrival, plannedArrival]
      .map((time) => readLocalTime(time, timeZone)?.date)
      .find((found) => found !== undefined);
    if (date) {
      return date;
    }
  }
  return undefined;
}
