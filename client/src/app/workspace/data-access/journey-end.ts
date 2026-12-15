import type { JourneyFiles } from './journey-files';
import { indexJourney } from './journey-projection';

const TP_INFORMATION = 'TP_Information';
const END_OF_JOURNEY = 'End_of_Journey';

/** The JourneyProfile constraint of the last Service Point in Journey order. */
export function lastServicePointConstraint(files: JourneyFiles): Element | undefined {
  return servicePointConstraints(files).at(-1);
}

/**
 * Marks the constraint of the last Service Point in Journey order with `End_of_Journey`, and
 * removes the mark from every other Service Point. A `None` stays, and so does every constraint
 * that is already right. The client runs this after an edit that adds, removes or moves a
 * Service Point, never on upload.
 */
export function markEndOfJourney(files: JourneyFiles): void {
  const constraints = servicePointConstraints(files);
  const last = constraints.at(-1);
  for (const constraint of constraints) {
    const marked = constraint.getAttribute(TP_INFORMATION) === END_OF_JOURNEY;
    if (constraint === last && !marked) {
      constraint.setAttribute(TP_INFORMATION, END_OF_JOURNEY);
    } else if (constraint !== last && marked) {
      constraint.removeAttribute(TP_INFORMATION);
    }
  }
}

function servicePointConstraints(files: JourneyFiles): Element[] {
  return indexJourney(files).flatMap((entry) => ('nodes' in entry ? [entry.nodes.constraint] : []));
}
