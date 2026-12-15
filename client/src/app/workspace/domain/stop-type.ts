/**
 * The Stop type of a Service Point: the first `StopType` of `StoppingPointInformation` in its
 * JourneyProfile constraint. Only a stop has one.
 */
export interface StopType {
  /** The `teltsi_TrainActivityType` code, as the file holds it. */
  readonly activity: string;
  /** Undefined when the file does not state `mandatoryStop`. */
  readonly mandatoryStop?: boolean;
  /** Undefined when the file does not state `plannedStop`. */
  readonly plannedStop?: boolean;
}

/**
 * The standard activity codes that the client labels, in code order. A national code, such as
 * `CZ01`, or another code has no label and shows as the file holds it.
 */
export const STOP_ACTIVITIES = Array.from({ length: 29 }, (_, index) =>
  String(index + 1).padStart(4, '0'),
);

/** Whether a Service Point with this `TP_StopSkipPass` can have a Stop type: only a stop can. */
export function canHaveStopType(stopSkipPass: string | undefined): boolean {
  return stopSkipPass === 'Stopping_Point';
}

/** The activity of a new Stop type: a commercial stop. */
export const NEW_STOP_ACTIVITY = '0001';
