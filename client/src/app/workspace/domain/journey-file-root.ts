/** The roots of the Journey files: the Profiles, then the auxiliary files. */
export const JOURNEY_FILE_ROOTS = [
  'JourneyProfile',
  'SegmentProfile',
  'TrainCharacteristics',
  'RelatedTrainInformation',
  'G2B_EventPayload',
] as const;

export type JourneyFileRoot = (typeof JOURNEY_FILE_ROOTS)[number];
