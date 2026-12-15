import { canHaveStopType, NEW_STOP_ACTIVITY, type StopType } from '../domain';
import { children, childText, firstChild } from './sfera-xml-lookup';
import { insertChild, insertTree, removeElement, setOrRemoveValue } from './xml-edit';

const ACTIVITY = 'teltsi_TrainActivityType';
const INFORMATION = 'StoppingPointInformation';

/** The first `StopType` of the constraint. A second or later one is Unmodeled content. */
export function readStopType(constraint: Element): StopType | undefined {
  const stopType = firstStopType(constraint);
  if (!stopType) {
    return undefined;
  }
  const mandatoryStop = readBoolean(stopType.getAttribute('mandatoryStop'));
  const plannedStop = readBoolean(stopType.getAttribute('plannedStop'));
  return {
    activity: childText(stopType, ACTIVITY) ?? '',
    ...(mandatoryStop !== undefined && { mandatoryStop }),
    ...(plannedStop !== undefined && { plannedStop }),
  };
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
    firstChild(constraint, INFORMATION) ??
    insertChild(constraint, INFORMATION, [
      'StoppingPointDepartureDetails',
      'TimingPointConstraints_NSPs',
    ]);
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
      setOrRemoveValue(stopType, name, value[name]?.toString());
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
