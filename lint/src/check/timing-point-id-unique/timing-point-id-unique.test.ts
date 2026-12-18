import { expect, test } from 'vitest';
import type { KeyedDocumentFacts, SegmentProfile, TimingPoint } from '../../model';
import { checkTimingPointIdUnique } from './timing-point-id-unique';

function timingPoint(id: string, line: number): TimingPoint {
  return { id, line, path: `/SegmentProfile/SP_Points/TimingPoint[${line}]` };
}

function segmentProfile(id: string, ...timingPoints: TimingPoint[]): SegmentProfile {
  return { id, versionMajor: '1', line: 2, path: '/SegmentProfile', timingPoints, signals: [] };
}

function document(key: string, ...segmentProfiles: SegmentProfile[]): KeyedDocumentFacts {
  return {
    key,
    journeyProfiles: 0,
    segmentProfiles,
    segmentProfileReferences: [],
    trainCharacteristics: [],
    trainCharacteristicsRefs: [],
  };
}

test('each TimingPoint after the first with the same TP_ID in one SegmentProfile gives one error on its line', () => {
  const diagnostics = checkTimingPointIdUnique([
    document(
      'sp.xml',
      segmentProfile(
        'SP_A',
        timingPoint('TP_1', 7),
        timingPoint('TP_2', 8),
        timingPoint('TP_1', 9),
        timingPoint('TP_1', 10),
      ),
    ),
  ]);

  expect(diagnostics).toEqual([
    {
      key: 'sp.xml',
      ruleId: 'timing-point-id-unique',
      severity: 'error',
      message:
        "TP_ID 'TP_1' is on more than one TimingPoint of SegmentProfile 'SP_A'. The first one is on line 7.",
      line: 9,
      path: '/SegmentProfile/SP_Points/TimingPoint[9]',
      hint: "Give the TimingPoint a TP_ID that no other TimingPoint of SegmentProfile 'SP_A' has.",
    },
    {
      key: 'sp.xml',
      ruleId: 'timing-point-id-unique',
      severity: 'error',
      message:
        "TP_ID 'TP_1' is on more than one TimingPoint of SegmentProfile 'SP_A'. The first one is on line 7.",
      line: 10,
      path: '/SegmentProfile/SP_Points/TimingPoint[10]',
      hint: "Give the TimingPoint a TP_ID that no other TimingPoint of SegmentProfile 'SP_A' has.",
    },
  ]);
});

test('the same TP_ID in two different SegmentProfiles gives no diagnostic', () => {
  const diagnostics = checkTimingPointIdUnique([
    document(
      'reply.xml',
      segmentProfile('SP_A', timingPoint('TP_1', 7)),
      segmentProfile('SP_B', timingPoint('TP_1', 12)),
    ),
    document('sp.xml', segmentProfile('SP_C', timingPoint('TP_1', 7))),
  ]);

  expect(diagnostics).toEqual([]);
});

test('two documents with the same SegmentProfile are two SegmentProfiles', () => {
  const diagnostics = checkTimingPointIdUnique([
    document('sp.xml', segmentProfile('SP_A', timingPoint('TP_1', 7))),
    document('copy.xml', segmentProfile('SP_A', timingPoint('TP_1', 7))),
  ]);

  expect(diagnostics).toEqual([]);
});

test('TP_IDs that differ only in case are different TP_IDs', () => {
  const diagnostics = checkTimingPointIdUnique([
    document('sp.xml', segmentProfile('SP_A', timingPoint('TP_a', 7), timingPoint('TP_A', 8))),
  ]);

  expect(diagnostics).toEqual([]);
});
