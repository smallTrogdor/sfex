import { expect, test } from 'vitest';
import type { JourneyDocument } from '../../model';
import { checkJourneyProfilePresent } from './journey-profile-present';

function document(key: string, journeyProfiles: number): JourneyDocument {
  return {
    key,
    journeyProfiles,
    segmentProfiles: [],
    segmentProfileReferences: [],
    trainCharacteristics: [],
    trainCharacteristicsRefs: [],
  };
}

test('a Journey without a JourneyProfile gives one warning about the Journey', () => {
  const diagnostics = checkJourneyProfilePresent([document('sp.xml', 0), document('tc.xml', 0)]);

  expect(diagnostics).toEqual([
    {
      key: null,
      ruleId: 'journey-profile-present',
      severity: 'warning',
      message: 'The Journey has no JourneyProfile.',
      hint: 'Add a JourneyProfile that references the SegmentProfiles of the Journey.',
    },
  ]);
});

test('an empty Journey gives the same warning', () => {
  expect(checkJourneyProfilePresent([]).map(({ ruleId }) => ruleId)).toEqual([
    'journey-profile-present',
  ]);
});

test.each([
  ['one JourneyProfile', [document('jp.xml', 1), document('sp.xml', 0)]],
  ['two JourneyProfiles in one document', [document('reply.xml', 2)]],
  ['JourneyProfiles in two documents', [document('a.xml', 1), document('b.xml', 1)]],
])('a Journey with %s gives no warning', (_, journey) => {
  expect(checkJourneyProfilePresent(journey)).toEqual([]);
});
