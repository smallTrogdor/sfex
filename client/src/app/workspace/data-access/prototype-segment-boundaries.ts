// PROTOTYPE for #66. Throwaway code, not for main.
import type { JourneyFiles } from './journey-files';
import { children, sameSegmentProfile } from './sfera-xml-lookup';

/** One SegmentProfileReference of the JourneyProfile, as the Segment view prototype shows it. */
export interface PrototypeSegmentBoundary {
  readonly segmentIndex: number;
  readonly segmentProfileId: string;
  readonly name?: string;
  readonly length?: string;
  readonly uploaded: boolean;
}

/** Every SegmentProfileReference in JourneyProfile order, uploaded or not. */
export function readPrototypeSegmentBoundaries(files: JourneyFiles): PrototypeSegmentBoundary[] {
  if (!files.journeyProfile) {
    return [];
  }
  const profiles = files.segmentProfiles.map((document) => document.xml.documentElement);
  return children(files.journeyProfile.xml.documentElement, 'SegmentProfileReference').map(
    (reference, segmentIndex) => {
      const profile = profiles.find((candidate) => sameSegmentProfile(reference, candidate));
      return {
        segmentIndex,
        segmentProfileId: reference.getAttribute('SP_ID') ?? '',
        name: profile?.getAttribute('SP_Name') ?? undefined,
        length: profile?.getAttribute('SP_Length') ?? undefined,
        uploaded: profile !== undefined,
      };
    },
  );
}
