/** The `TP_StopSkipPass` values of a JourneyProfile constraint, with the label the user sees. */
export const STOP_SKIP_PASS = [
  { value: 'Stopping_Point', label: 'Stop' },
  { value: 'Skipped_Stopping_Point', label: 'Skip' },
  { value: 'Passing_Point', label: 'Pass' },
] as const;

export type StopSkipPass = (typeof STOP_SKIP_PASS)[number]['value'];

/** Shows an unknown value as it is in the file. */
export function stopSkipPassLabel(value: string | undefined): string {
  return STOP_SKIP_PASS.find((option) => option.value === value)?.label ?? value ?? '';
}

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
