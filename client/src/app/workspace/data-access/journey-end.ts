import type { JourneyFiles } from './journey-files';
import { indexJourney, type IndexedJourneyPoint } from './journey-projection';

const TP_INFORMATION = 'TP_Information';
const END_OF_JOURNEY = 'End_of_Journey';

/** The JourneyProfile constraints of the Service Points, in Journey order. */
export function servicePointOrder(entries: readonly IndexedJourneyPoint[]): readonly Element[] {
  return entries.flatMap((entry) => ('nodes' in entry ? [entry.nodes.constraint] : []));
}

/**
 * Keeps `End_of_Journey` on the last Service Point after an edit. When the edit added, removed or
 * moved a Service Point, so that the Service Points in Journey order are no longer `before`, the
 * last one gets the mark and every other one loses it. A `None` stays. Any other edit, and the
 * upload, leave `TP_Information` as the file has it.
 */
export function keepEndOfJourney(files: JourneyFiles, before: readonly Element[]): void {
  const constraints = servicePointOrder(indexJourney(files));
  if (
    constraints.length === before.length &&
    constraints.every((constraint, index) => constraint === before[index])
  ) {
    return;
  }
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
