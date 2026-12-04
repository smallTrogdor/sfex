import type { SferaDocument } from './sfera-file';

/** The uploaded documents sorted by root. Each group keeps the upload order. */
export interface JourneyFiles {
  /** The first JourneyProfile. Several JourneyProfiles are out of scope. */
  readonly journeyProfile?: SferaDocument;
  readonly segmentProfiles: readonly SferaDocument[];
  readonly trainCharacteristics?: SferaDocument;
}

export function sortJourneyFiles(documents: readonly SferaDocument[]): JourneyFiles {
  return {
    journeyProfile: documents.find((document) => document.root === 'JourneyProfile'),
    segmentProfiles: documents.filter((document) => document.root === 'SegmentProfile'),
    trainCharacteristics: documents.find((document) => document.root === 'TrainCharacteristics'),
  };
}
