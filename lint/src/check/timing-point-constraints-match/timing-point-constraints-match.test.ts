import { expect, test } from 'vitest';
import type {
  KeyedDocumentFacts,
  SegmentProfile,
  SegmentProfileReference,
  TimingPointConstraints,
} from '../../model';
import { checkTimingPointConstraintsMatch } from './timing-point-constraints-match';

function segmentProfile(id: string, ...timingPointIds: string[]): SegmentProfile {
  return {
    id,
    versionMajor: '1',
    line: 2,
    path: '/SegmentProfile',
    timingPoints: timingPointIds.map((timingPointId, index) => ({
      id: timingPointId,
      line: 7 + index,
      path: `/SegmentProfile/SP_Points/TimingPoint[${index + 1}]`,
    })),
    signals: [],
  };
}

function constraints(timingPointId: string, line: number): TimingPointConstraints {
  return {
    timingPointId,
    line,
    path: `/JourneyProfile/SegmentProfileReference/TimingPointConstraints[${line}]`,
  };
}

function reference(
  id: string,
  ...timingPointConstraints: TimingPointConstraints[]
): SegmentProfileReference {
  return {
    id,
    versionMajor: '1',
    line: 4,
    path: '/JourneyProfile/SegmentProfileReference',
    timingPointConstraints,
  };
}

function journeyProfile(
  ...segmentProfileReferences: SegmentProfileReference[]
): KeyedDocumentFacts {
  return {
    key: 'jp.xml',
    journeyProfiles: 1,
    segmentProfiles: [],
    segmentProfileReferences,
    trainCharacteristics: [],
    trainCharacteristicsRefs: [],
  };
}

test('a constraint on a TP_ID that the referenced SegmentProfile does not have gives one error on the TimingPointConstraints', () => {
  const toA = reference('SP_A', constraints('TP_1', 5), constraints('TP_9', 10));

  const diagnostics = checkTimingPointConstraintsMatch(
    [journeyProfile(toA)],
    new Map([[toA, segmentProfile('SP_A', 'TP_1', 'TP_2')]]),
  );

  expect(diagnostics).toEqual([
    {
      key: 'jp.xml',
      ruleId: 'timing-point-constraints-match',
      severity: 'error',
      message:
        "The TimingPointConstraints refers to TP_ID 'TP_9', which no TimingPoint of SegmentProfile 'SP_A' has.",
      line: 10,
      path: '/JourneyProfile/SegmentProfileReference/TimingPointConstraints[10]',
      hint: "Correct the TP_ID of the TP_ID_Reference, or add a TimingPoint with TP_ID 'TP_9' to SegmentProfile 'SP_A'.",
    },
  ]);
});

test('a TP_ID that only another SegmentProfile of the Journey file set has gives the same error', () => {
  const toA = reference('SP_A', constraints('TP_B', 5));
  const toB = reference('SP_B', constraints('TP_B', 15));

  const diagnostics = checkTimingPointConstraintsMatch(
    [journeyProfile(toA, toB)],
    new Map([
      [toA, segmentProfile('SP_A', 'TP_A')],
      [toB, segmentProfile('SP_B', 'TP_B')],
    ]),
  );

  expect(diagnostics.map(({ line, message }) => [line, message])).toEqual([
    [
      5,
      "The TimingPointConstraints refers to TP_ID 'TP_B', which no TimingPoint of SegmentProfile 'SP_A' has.",
    ],
  ]);
});

test('a reference that resolves to no SegmentProfile gives no diagnostic', () => {
  const unresolvedReference = reference('SP_A', constraints('TP_1', 5), constraints('TP_1', 10));

  expect(
    checkTimingPointConstraintsMatch([journeyProfile(unresolvedReference)], new Map()),
  ).toEqual([]);
});

test('each TimingPointConstraints after the first with the same TP_ID in one SegmentProfileReference gives one error on its line', () => {
  const toA = reference(
    'SP_A',
    constraints('TP_1', 5),
    constraints('TP_2', 10),
    constraints('TP_1', 15),
    constraints('TP_1', 20),
  );

  const diagnostics = checkTimingPointConstraintsMatch(
    [journeyProfile(toA)],
    new Map([[toA, segmentProfile('SP_A', 'TP_1', 'TP_2')]]),
  );

  expect(diagnostics).toEqual([
    {
      key: 'jp.xml',
      ruleId: 'timing-point-constraints-match',
      severity: 'error',
      message:
        "The SegmentProfileReference to 'SP_A' constrains TP_ID 'TP_1' more than once. The first TimingPointConstraints is on line 5.",
      line: 15,
      path: '/JourneyProfile/SegmentProfileReference/TimingPointConstraints[15]',
      hint: 'Remove this TimingPointConstraints, or model the second pass of the train in its own SegmentProfile with its own SegmentProfileReference.',
    },
    {
      key: 'jp.xml',
      ruleId: 'timing-point-constraints-match',
      severity: 'error',
      message:
        "The SegmentProfileReference to 'SP_A' constrains TP_ID 'TP_1' more than once. The first TimingPointConstraints is on line 5.",
      line: 20,
      path: '/JourneyProfile/SegmentProfileReference/TimingPointConstraints[20]',
      hint: 'Remove this TimingPointConstraints, or model the second pass of the train in its own SegmentProfile with its own SegmentProfileReference.',
    },
  ]);
});

test('the same TP_ID constrained in two different SegmentProfileReferences gives no diagnostic', () => {
  const toA = reference('SP_A', constraints('TP_1', 5));
  const toB = reference('SP_B', constraints('TP_1', 15));

  const diagnostics = checkTimingPointConstraintsMatch(
    [journeyProfile(toA, toB)],
    new Map([
      [toA, segmentProfile('SP_A', 'TP_1')],
      [toB, segmentProfile('SP_B', 'TP_1')],
    ]),
  );

  expect(diagnostics).toEqual([]);
});

test('a repeated constraint on a TP_ID that the SegmentProfile does not have gives both errors', () => {
  const toA = reference('SP_A', constraints('TP_9', 5), constraints('TP_9', 10));

  const diagnostics = checkTimingPointConstraintsMatch(
    [journeyProfile(toA)],
    new Map([[toA, segmentProfile('SP_A', 'TP_1')]]),
  );

  expect(diagnostics.map(({ line, message }) => [line, message.split(',')[0]])).toEqual([
    [5, "The TimingPointConstraints refers to TP_ID 'TP_9'"],
    [10, "The TimingPointConstraints refers to TP_ID 'TP_9'"],
    [
      10,
      "The SegmentProfileReference to 'SP_A' constrains TP_ID 'TP_9' more than once. The first TimingPointConstraints is on line 5.",
    ],
  ]);
});

test('a constraint on a TP_ID that two TimingPoints of the SegmentProfile have gives no diagnostic', () => {
  // `timing-point-id-unique` reports the second TimingPoint.
  const toA = reference('SP_A', constraints('TP_1', 5));

  const diagnostics = checkTimingPointConstraintsMatch(
    [journeyProfile(toA)],
    new Map([[toA, segmentProfile('SP_A', 'TP_1', 'TP_1')]]),
  );

  expect(diagnostics).toEqual([]);
});
