import { canSetTime, type ServicePointTimes, type TimeField } from '../domain';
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
  const times: Record<string, string | null | undefined> = {
    arrival: constraint.getAttribute(ARRIVAL_ATTRIBUTES.arrival),
    plannedArrival: constraint.getAttribute(ARRIVAL_ATTRIBUTES.plannedArrival),
    departure: departure?.getAttribute('departureTime'),
    plannedDeparture: departure?.getAttribute('plannedDepartureTime'),
  };
  return Object.fromEntries(
    Object.entries(times).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}

/**
 * Sets one of the four times of the constraint to the UTC text, or clears it when undefined. The
 * XSD requires `departureTime` on `StoppingPointDepartureDetails`: a Departure time creates the
 * element after `StoppingPointInformation`, clearing it removes the element with everything on it,
 * and a Planned departure time needs a Departure time.
 */
export function setTime(constraint: Element, field: TimeField, value: string | undefined): void {
  if (!canSetTime(readTimes(constraint), field)) {
    return;
  }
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
