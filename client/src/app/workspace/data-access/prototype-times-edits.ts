// PROTOTYPE (#142): reads and writes the four times and the Stop type on a
// TimingPointConstraints. Throwaway with the prototype.
import type { ServicePointTimes, StopType, TimeField } from '../domain';
import { children, childText, firstChild } from './sfera-xml-lookup';
import { insertChild, insertTree, removeElement } from './xml-edit';

const DEPARTURE = 'StoppingPointDepartureDetails';
const INFORMATION = 'StoppingPointInformation';
const NSPS = 'TimingPointConstraints_NSPs';

export function readTimes(constraint: Element): ServicePointTimes {
  const departure = firstChild(constraint, DEPARTURE);
  return {
    arrival: constraint.getAttribute('TP_latestArrivalTime') ?? undefined,
    plannedArrival: constraint.getAttribute('TP_PlannedLatestArrivalTime') ?? undefined,
    departure: departure?.getAttribute('departureTime') ?? undefined,
    plannedDeparture: departure?.getAttribute('plannedDepartureTime') ?? undefined,
  };
}

export function readStopType(constraint: Element): StopType | undefined {
  const stopType = firstChild(firstChild(constraint, INFORMATION), 'StopType');
  return stopType
    ? {
        activity: childText(stopType, 'teltsi_TrainActivityType') ?? '',
        mandatoryStop: readBoolean(stopType.getAttribute('mandatoryStop')),
        plannedStop: readBoolean(stopType.getAttribute('plannedStop')),
      }
    : undefined;
}

function readBoolean(text: string | null): boolean | undefined {
  return text === null ? undefined : text === 'true' || text === '1';
}

/** Clearing the Departure time removes the whole element, and the Planned departure time with it. */
export function setTime(constraint: Element, field: TimeField, value: string | undefined): void {
  if (field === 'arrival' || field === 'plannedArrival') {
    setOrRemove(
      constraint,
      field === 'arrival' ? 'TP_latestArrivalTime' : 'TP_PlannedLatestArrivalTime',
      value,
    );
    return;
  }
  const departure = firstChild(constraint, DEPARTURE);
  if (field === 'departure') {
    if (value === undefined) {
      if (departure) {
        removeElement(departure);
      }
    } else {
      (departure ?? insertChild(constraint, DEPARTURE, [NSPS])).setAttribute(
        'departureTime',
        value,
      );
    }
  } else if (departure) {
    setOrRemove(departure, 'plannedDepartureTime', value);
  }
}

export function setStopType(constraint: Element, value: StopType | undefined): void {
  if (!value) {
    removeStopType(constraint);
    return;
  }
  const information =
    firstChild(constraint, INFORMATION) ?? insertChild(constraint, INFORMATION, [DEPARTURE, NSPS]);
  const stopType =
    firstChild(information, 'StopType') ??
    insertTree(
      information,
      { name: 'StopType', children: [{ name: 'teltsi_TrainActivityType', text: value.activity }] },
      children(information)[0],
    );
  const activity = firstChild(stopType, 'teltsi_TrainActivityType');
  if (activity) {
    activity.textContent = value.activity;
  }
  setOrRemove(stopType, 'plannedStop', value.plannedStop?.toString());
  setOrRemove(stopType, 'mandatoryStop', value.mandatoryStop?.toString());
}

/** Removes every StopType, and the StoppingPointInformation when nothing else is in it. */
export function removeStopType(constraint: Element): void {
  const information = firstChild(constraint, INFORMATION);
  if (!information) {
    return;
  }
  children(information, 'StopType').forEach(removeElement);
  if (children(information).length === 0 && information.attributes.length === 0) {
    removeElement(information);
  }
}

function setOrRemove(element: Element, name: string, value: string | undefined): void {
  if (value === undefined) {
    element.removeAttribute(name);
  } else {
    element.setAttribute(name, value);
  }
}
