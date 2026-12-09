import type { JourneyFile } from './sfera-file';

/** The uploaded documents sorted by root. Each group keeps the upload order. */
export interface JourneyFiles {
  /** The first JourneyProfile. Several JourneyProfiles are out of scope. */
  readonly journeyProfile?: JourneyFile;
  readonly segmentProfiles: readonly JourneyFile[];
  readonly trainCharacteristics?: JourneyFile;
}

export function sortJourneyFiles(documents: readonly JourneyFile[]): JourneyFiles {
  return {
    journeyProfile: documents.find((document) => document.root === 'JourneyProfile'),
    segmentProfiles: documents.filter((document) => document.root === 'SegmentProfile'),
    trainCharacteristics: documents.find((document) => document.root === 'TrainCharacteristics'),
  };
}
