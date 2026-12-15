import {
  canHaveStopType,
  canSetTime,
  NEW_STOP_ACTIVITY,
  type ServicePointTimes,
  type StopType,
  type TimeField,
} from '../domain';
import { children, childText, firstChild } from './sfera-xml-lookup';
import { insertChild, insertTree, removeElement } from './xml-edit';

const ACTIVITY = 'teltsi_TrainActivityType';
const INFORMATION = 'StoppingPointInformation';
const DEPARTURE = 'StoppingPointDepartureDetails';
const NSPS = 'TimingPointConstraints_NSPs';

/** The four times of a JourneyProfile constraint, as the file holds them. */
export function readTimes(constraint: Element): ServicePointTimes {
  const departure = firstChild(constraint, DEPARTURE);
  return withoutUndefined({
    arrival: constraint.getAttribute('TP_latestArrivalTime') ?? undefined,
    plannedArrival: constraint.getAttribute('TP_PlannedLatestArrivalTime') ?? undefined,
    departure: departure?.getAttribute('departureTime') ?? undefined,
    plannedDeparture: departure?.getAttribute('plannedDepartureTime') ?? undefined,
  });
}

/** The first `StopType` of the constraint. A second or later one is Unmodeled content. */
export function readStopType(constraint: Element): StopType | undefined {
  const stopType = firstStopType(constraint);
  return (
    stopType &&
    withoutUndefined({
      activity: childText(stopType, ACTIVITY) ?? '',
      mandatoryStop: readBoolean(stopType.getAttribute('mandatoryStop')),
      plannedStop: readBoolean(stopType.getAttribute('plannedStop')),
    })
  );
}

/** The attribute of the constraint that holds each arrival time. */
const ARRIVAL_ATTRIBUTES = {
  arrival: 'TP_latestArrivalTime',
  plannedArrival: 'TP_PlannedLatestArrivalTime',
} as const;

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
    setOrRemove(constraint, ARRIVAL_ATTRIBUTES[field], value);
    return;
  }
  const details = firstChild(constraint, DEPARTURE);
  if (field === 'plannedDeparture') {
    // canSetTime has made sure that the element exists.
    if (details) {
      setOrRemove(details, 'plannedDepartureTime', value);
    }
  } else if (value !== undefined) {
    (details ?? insertChild(constraint, DEPARTURE, [NSPS])).setAttribute('departureTime', value);
  } else if (details) {
    removeElement(details);
  }
}

/**
 * Gives a stop without a Stop type one with the activity of a commercial stop, as the first child of
 * `StoppingPointInformation`. Creates that element before `StoppingPointDepartureDetails` and the
 * NSPs when it is missing. Does nothing on a skip or a pass, or on a stop that has a Stop type.
 */
export function addStopType(constraint: Element): void {
  if (!canHaveStopType(constraint.getAttribute('TP_StopSkipPass') ?? undefined)) {
    return;
  }
  if (firstStopType(constraint)) {
    return;
  }
  const parent =
    firstChild(constraint, INFORMATION) ?? insertChild(constraint, INFORMATION, [DEPARTURE, NSPS]);
  insertTree(
    parent,
    { name: 'StopType', children: [{ name: ACTIVITY, text: NEW_STOP_ACTIVITY }] },
    children(parent)[0],
  );
}

/**
 * Writes the Stop type into the first `StopType` of the constraint. Only what differs from the
 * file changes, so a code without a label and a `1` for true stay as they are. Does nothing when
 * the constraint has no Stop type.
 */
export function setStopType(constraint: Element, value: StopType): void {
  const stopType = firstStopType(constraint);
  const current = stopType && readStopType(constraint);
  if (!stopType || !current) {
    return;
  }
  if (current.activity !== value.activity) {
    (
      firstChild(stopType, ACTIVITY) ??
      insertTree(stopType, { name: ACTIVITY }, children(stopType)[0])
    ).textContent = value.activity;
  }
  // The XSD order of the attributes.
  for (const name of ['plannedStop', 'mandatoryStop'] as const) {
    if (current[name] !== value[name]) {
      setOrRemove(stopType, name, value[name]?.toString());
    }
  }
}

/**
 * Removes the Stop type, which is the first `StopType`, or every `StopType` of the constraint.
 * `StoppingPointInformation` goes with it once it has no child element and no attribute.
 */
export function removeStopType(constraint: Element, which: 'first' | 'all'): void {
  const information = firstChild(constraint, INFORMATION);
  const stopTypes = children(information, 'StopType');
  if (!information || stopTypes.length === 0) {
    return;
  }
  (which === 'all' ? stopTypes : stopTypes.slice(0, 1)).forEach(removeElement);
  if (information.childElementCount === 0 && information.attributes.length === 0) {
    removeElement(information);
  }
}

/** The first `StopType` of the constraint, which holds its Stop type. */
function firstStopType(constraint: Element): Element | undefined {
  return firstChild(firstChild(constraint, INFORMATION), 'StopType');
}

/** Sets the attribute, or removes it when the value is undefined. */
function setOrRemove(element: Element, name: string, value: string | undefined): void {
  if (value === undefined) {
    element.removeAttribute(name);
  } else {
    element.setAttribute(name, value);
  }
}

/** An `xs:boolean`: `true` or `1`, `false` or `0`. Undefined when the file states none. */
function readBoolean(text: string | null): boolean | undefined {
  switch (text?.trim()) {
    case 'true':
    case '1':
      return true;
    case 'false':
    case '0':
      return false;
    default:
      return undefined;
  }
}

/** The object without the properties that are undefined, so that it compares by what it states. */
function withoutUndefined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T;
}
