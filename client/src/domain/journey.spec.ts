import { expectTypeOf } from 'vitest';
import {
  createEmptyJourney,
  type Journey,
  type JourneyProfile,
  type SegmentProfile,
  type TrainCharacteristics,
  type SegmentProfileReference,
} from './journey';

describe('createEmptyJourney', () => {
  it('starts with one JourneyProfile and empty definition and reference collections', () => {
    expect(createEmptyJourney()).toEqual({
      journeyProfile: { segmentProfileReferences: [] },
      segmentProfiles: [],
      trainCharacteristics: [],
    });
  });

  it('creates independent JourneyProfiles and mutable collections', () => {
    const first = createEmptyJourney();
    const second = createEmptyJourney();
    first.segmentProfiles.push({});
    first.trainCharacteristics.push({});
    first.journeyProfile.segmentProfileReferences.push({ trainCharacteristicsRefs: [] });
    expect(second).toEqual({
      journeyProfile: { segmentProfileReferences: [] },
      segmentProfiles: [],
      trainCharacteristics: [],
    });
    expect(first.journeyProfile).not.toBe(second.journeyProfile);
  });
});

describe('Journey segment contract (compile-time, not reference validation)', () => {
  it('supports separate definitions, ordered repeated occurrences, and drafts', () => {
    expectTypeOf<Journey['journeyProfile']>().toEqualTypeOf<JourneyProfile>();
    expectTypeOf<Journey['segmentProfiles']>().toEqualTypeOf<SegmentProfile[]>();
    expectTypeOf<Journey['trainCharacteristics']>().toEqualTypeOf<TrainCharacteristics[]>();
    expectTypeOf<JourneyProfile['segmentProfileReferences']>().toEqualTypeOf<
      SegmentProfileReference[]
    >();
    expectTypeOf<SegmentProfile['id']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SegmentProfile['majorVersion']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SegmentProfile['minorVersion']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SegmentProfileReference['targetId']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SegmentProfileReference['majorVersion']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SegmentProfileReference['minorVersion']>().toEqualTypeOf<string | undefined>();

    // These assignments are checked by tsc; they do not exercise a resolver.
    const journey: Journey = {
      journeyProfile: {
        segmentProfileReferences: [
          {
            targetId: 'segment-A',
            majorVersion: '01',
            minorVersion: '002',
            trainCharacteristicsRefs: [],
          },
          { targetId: 'segment-B', majorVersion: '2', trainCharacteristicsRefs: [] },
          {
            targetId: 'segment-A',
            majorVersion: '01',
            minorVersion: '002',
            trainCharacteristicsRefs: [],
          },
          { targetId: 'not-yet-defined', minorVersion: ' 03 ', trainCharacteristicsRefs: [] },
          { trainCharacteristicsRefs: [] },
        ],
      },
      segmentProfiles: [
        { id: 'segment-A', majorVersion: '01', minorVersion: '002' },
        { id: 'segment-B', majorVersion: '2' },
        {},
      ],
      trainCharacteristics: [],
    };
    expectTypeOf(journey).toEqualTypeOf<Journey>();
  });
});
