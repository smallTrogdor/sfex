/**
 * The roots of the JourneyFiles: the JourneyProfile, SegmentProfile and TrainCharacteristics, then
 * the AuxiliaryJourneyFiles.
 */
export const JOURNEY_FILE_ROOTS = [
  'JourneyProfile',
  'SegmentProfile',
  'TrainCharacteristics',
  'RelatedTrainInformation',
  'G2B_EventPayload',
] as const;

export type JourneyFileRoot = (typeof JOURNEY_FILE_ROOTS)[number];
