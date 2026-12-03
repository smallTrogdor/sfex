import { expectTypeOf } from 'vitest';
import {
  type Journey,
  type JourneyProfile,
  type SegmentProfile,
  type SegmentProfileReference,
  type TrainCharacteristics,
  type TrainCharacteristicsRef,
} from './journey';

describe('Journey TrainCharacteristics contract (compile-time, not validation)', () => {
  it('keeps optional string identity and versions on definitions and references', () => {
    expectTypeOf<TrainCharacteristics['id']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<TrainCharacteristics['majorVersion']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<TrainCharacteristics['minorVersion']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<TrainCharacteristicsRef['targetId']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<TrainCharacteristicsRef['majorVersion']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<TrainCharacteristicsRef['minorVersion']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SegmentProfileReference['trainCharacteristicsRefs']>().toEqualTypeOf<
      TrainCharacteristicsRef[]
    >();
    expectTypeOf<
      Extract<keyof JourneyProfile, 'trainCharacteristicsRefs'>
    >().toEqualTypeOf<never>();
    expectTypeOf<
      Extract<keyof SegmentProfile, 'trainCharacteristicsRefs'>
    >().toEqualTypeOf<never>();
  });

  it('supports a complete Journey with TrainCharacteristicsRefs on individual occurrences', () => {
    // Compact synthetic prior art: train 1513 places a reference on the first occurrence.
    // tsc checks this data contract; no runtime resolution or version matching is implied.
    const journey: Journey = {
      journeyProfile: {
        segmentProfileReferences: [
          {
            targetId: 'segment-A',
            majorVersion: '01',
            minorVersion: '002',
            trainCharacteristicsRefs: [
              { targetId: 'train-1513', majorVersion: '01', minorVersion: ' 003 ' },
            ],
          },
          {
            targetId: 'segment-B',
            majorVersion: '2',
            minorVersion: '0',
            trainCharacteristicsRefs: [
              { targetId: 'train-1513', majorVersion: '01', minorVersion: ' 003 ' },
              { targetId: 'train-alternate', majorVersion: '04', minorVersion: '005' },
            ],
          },
          {
            targetId: 'segment-A',
            majorVersion: '01',
            minorVersion: '002',
            trainCharacteristicsRefs: [],
          },
        ],
      },
      segmentProfiles: [
        { id: 'segment-A', majorVersion: '01', minorVersion: '002' },
        { id: 'segment-B', majorVersion: '2', minorVersion: '0' },
      ],
      trainCharacteristics: [
        { id: 'train-1513', majorVersion: '01', minorVersion: ' 003 ' },
        { id: 'train-alternate', majorVersion: '04', minorVersion: '005' },
      ],
    };
    expectTypeOf(journey).toEqualTypeOf<Journey>();
  });

  it('supports incomplete and unresolved TrainCharacteristicsRefs without invented values', () => {
    const journey: Journey = {
      journeyProfile: {
        segmentProfileReferences: [
          {
            trainCharacteristicsRefs: [
              {},
              { targetId: 'not-yet-defined' },
              { majorVersion: ' 01 ' },
              { minorVersion: '002' },
            ],
          },
        ],
      },
      segmentProfiles: [],
      trainCharacteristics: [{}, { id: 'draft' }, { majorVersion: '03' }, { minorVersion: '004' }],
    };
    expectTypeOf(journey).toEqualTypeOf<Journey>();
  });
});
