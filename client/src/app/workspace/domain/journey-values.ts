/** The `TP_StopSkipPass` values of a JourneyProfile constraint, in the order the user picks them. */
export const STOP_SKIP_PASS = [
  'Stopping_Point',
  'Skipped_Stopping_Point',
  'Passing_Point',
] as const;

export type StopSkipPass = (typeof STOP_SKIP_PASS)[number];

/** The values of the `SignalFunction` enumeration in the SFERA v4.00 XSD, in XSD order. */
export const SIGNAL_FUNCTIONS = [
  'entry',
  'exit',
  'intermediate',
  'advance',
  'block',
  'protection',
  'trainProtection',
  'groupMain',
  'groupIntermediate',
  'groupMainAndIntermediate',
  'standAloneIndicator',
  'trainDestinationOnlySignal',
  'intermediateExitSignal',
  'entryAndExit',
  'entryAndBlock',
  'further',
  'lxProtectionSignal',
  'distantOrRepeater',
  'laneChange',
] as const;
