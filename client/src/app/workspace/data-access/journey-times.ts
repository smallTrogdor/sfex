import {
  canSetTime,
  readStatedTime,
  type ServicePointTimes,
  type StatedTime,
  type TimeField,
} from '../domain';
import { firstChild } from './sfera-xml-lookup';
import { insertChild, removeElement, setOrRemoveValue } from './xml-edit';

const DEPARTURE = 'StoppingPointDepartureDetails';

/** The attribute of the constraint that holds each arrival time. */
const ARRIVAL_ATTRIBUTES = {
  arrival: 'TP_latestArrivalTime',
  plannedArrival: 'TP_PlannedLatestArrivalTime',
} as const;

/** The four times of a JourneyProfile constraint, as the file holds them. */
export function readTimes(constraint: Element): ServicePointTimes {
  const departure = firstChild(constraint, DEPARTURE);
  return {
    ...stated('arrival', constraint.getAttribute(ARRIVAL_ATTRIBUTES.arrival)),
    ...stated('plannedArrival', constraint.getAttribute(ARRIVAL_ATTRIBUTES.plannedArrival)),
    ...stated('departure', departure?.getAttribute('departureTime')),
    ...stated('plannedDeparture', departure?.getAttribute('plannedDepartureTime')),
  };
}

/**
 * Sets one of the four times of the constraint to the instant, or clears it when undefined. The
 * file gets it in UTC to the second with a `Z`, as TMS VAD writes it. The XSD requires
 * `departureTime` on `StoppingPointDepartureDetails`: a Departure time creates the element after
 * `StoppingPointInformation`, clearing it removes the element with everything on it, and a Planned
 * departure time needs a Departure time.
 */
export function setTime(constraint: Element, field: TimeField, instant: number | undefined): void {
  if (!canSetTime(readTimes(constraint), field)) {
    return;
  }
  const value = instant === undefined ? undefined : formatUtc(instant);
  if (field === 'arrival' || field === 'plannedArrival') {
    setOrRemoveValue(constraint, ARRIVAL_ATTRIBUTES[field], value);
    return;
  }
  const details = firstChild(constraint, DEPARTURE);
  if (field === 'plannedDeparture') {
    // canSetTime has made sure that the element exists.
    if (details) {
      setOrRemoveValue(details, 'plannedDepartureTime', value);
    }
  } else if (value !== undefined) {
    (details ?? insertChild(constraint, DEPARTURE, ['TimingPointConstraints_NSPs'])).setAttribute(
      'departureTime',
      value,
    );
  } else if (details) {
    removeElement(details);
  }
}

/** The time as a property of the times, or no property when the file states none. */
function stated(
  field: TimeField,
  text: string | null | undefined,
): Partial<Record<TimeField, StatedTime>> {
  return typeof text === 'string' ? { [field]: readStatedTime(text) } : {};
}

/** An instant as the file writes it: `YYYY-MM-DDTHH:mm:ssZ`, without a fraction of a second. */
function formatUtc(instant: number): string {
  return `${new Date(instant).toISOString().slice(0, 19)}Z`;
}
