export interface Journey {
  journeyProfile: JourneyProfile;
  segmentProfiles: SegmentProfile[];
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
}

export function createEmptyJourney(): Journey {
  return {
    journeyProfile: { segmentProfileReferences: [] },
    segmentProfiles: [],
  };
}
