import { expect, test } from 'vitest';
import type { KeyedDocumentFacts, SegmentProfile, Signal } from '../../model';
import { checkPhysicalSignalIdUnique } from './physical-signal-id-unique';

function signal(physicalId: string, line: number): Signal {
  return { physicalId, line, path: `/SegmentProfile/SP_Points/Signal[${line}]` };
}

function segmentProfile(id: string, ...signals: Signal[]): SegmentProfile {
  return { id, versionMajor: '1', line: 2, path: '/SegmentProfile', timingPoints: [], signals };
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

test('each Signal after the first with the same signal_ID_Physical in one SegmentProfile gives one error on its line', () => {
  const diagnostics = checkPhysicalSignalIdUnique([
    document(
      'sp.xml',
      segmentProfile(
        'SP_A',
        signal('S_1', 7),
        signal('S_2', 10),
        signal('S_1', 13),
        signal('S_1', 16),
      ),
    ),
  ]);

  expect(diagnostics).toEqual([
    {
      key: 'sp.xml',
      ruleId: 'physical-signal-id-unique',
      severity: 'error',
      message:
        "signal_ID_Physical 'S_1' is on more than one Signal of SegmentProfile 'SP_A'. The first one is on line 7.",
      line: 13,
      path: '/SegmentProfile/SP_Points/Signal[13]',
      hint: "Give the Signal a signal_ID_Physical that no other Signal of SegmentProfile 'SP_A' has.",
    },
    {
      key: 'sp.xml',
      ruleId: 'physical-signal-id-unique',
      severity: 'error',
      message:
        "signal_ID_Physical 'S_1' is on more than one Signal of SegmentProfile 'SP_A'. The first one is on line 7.",
      line: 16,
      path: '/SegmentProfile/SP_Points/Signal[16]',
      hint: "Give the Signal a signal_ID_Physical that no other Signal of SegmentProfile 'SP_A' has.",
    },
  ]);
});

test('the same signal_ID_Physical in two different SegmentProfiles gives no diagnostic', () => {
  const diagnostics = checkPhysicalSignalIdUnique([
    document(
      'reply.xml',
      segmentProfile('SP_A', signal('S_1', 7)),
      segmentProfile('SP_B', signal('S_1', 12)),
    ),
    document('sp.xml', segmentProfile('SP_C', signal('S_1', 7))),
  ]);

  expect(diagnostics).toEqual([]);
});
