import { expectTypeOf } from 'vitest';
import {
  createEmptyJourney,
  type Journey,
  type SegmentProfile,
  type SegmentProfileReference,
} from './journey';

describe('createEmptyJourney', () => {
  it('starts with one JourneyProfile and empty SegmentProfile collections', () => {
    expect(createEmptyJourney()).toEqual({
      journeyProfile: { segmentProfileReferences: [] },
      segmentProfiles: [],
    });
  });

  it('creates independent JourneyProfiles and mutable collections', () => {
    const first = createEmptyJourney();
    const second = createEmptyJourney();
    first.segmentProfiles.push({});
    first.journeyProfile.segmentProfileReferences.push({});
    expect(second).toEqual({
      journeyProfile: { segmentProfileReferences: [] },
      segmentProfiles: [],
    });
    expect(first.journeyProfile).not.toBe(second.journeyProfile);
  });
});

describe('Journey segment contract (compile-time, not reference validation)', () => {
  it('supports separate definitions, ordered repeated occurrences, and drafts', () => {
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
          { targetId: 'segment-A', majorVersion: '01', minorVersion: '002' },
          { targetId: 'segment-B', majorVersion: '2' },
          { targetId: 'segment-A', majorVersion: '01', minorVersion: '002' },
          { targetId: 'not-yet-defined', minorVersion: ' 03 ' },
          {},
        ],
      },
      segmentProfiles: [
        { id: 'segment-A', majorVersion: '01', minorVersion: '002' },
        { id: 'segment-B', majorVersion: '2' },
        {},
      ],
    };
    expectTypeOf(journey).toEqualTypeOf<Journey>();
  });
});
