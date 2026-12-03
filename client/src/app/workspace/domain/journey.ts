export interface Journey {
  journeyProfile: JourneyProfile;
  segmentProfiles: SegmentProfile[];
  trainCharacteristics: TrainCharacteristics[];
}

export interface JourneyProfile {
  segmentProfileReferences: SegmentProfileReference[];
}

export interface SegmentProfile {
  id?: string;
  majorVersion?: string;
  minorVersion?: string;
}

export interface SegmentProfileReference {
  targetId?: string;
  majorVersion?: string;
  minorVersion?: string;
  trainCharacteristicsRefs: TrainCharacteristicsRef[];
}

export interface TrainCharacteristics {
  id?: string;
  majorVersion?: string;
  minorVersion?: string;
}

export interface TrainCharacteristicsRef {
  targetId?: string;
  majorVersion?: string;
  minorVersion?: string;
}

export function createEmptyJourney(): Journey {
  return {
    journeyProfile: { segmentProfileReferences: [] },
    segmentProfiles: [],
    trainCharacteristics: [],
  };
}
