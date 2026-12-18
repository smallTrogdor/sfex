import { expect, test } from 'vitest';
import type { KeyedDocumentFacts } from '../../model';
import { checkJourneyProfilePresent } from './journey-profile-present';

function document(key: string, journeyProfiles: number): KeyedDocumentFacts {
  return {
    key,
    journeyProfiles,
    segmentProfiles: [],
    segmentProfileReferences: [],
    trainCharacteristics: [],
    trainCharacteristicsRefs: [],
  };
}

test('a Journey file set without a JourneyProfile gives one warning about the Journey file set', () => {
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

test('an empty Journey file set gives the same warning', () => {
  expect(checkJourneyProfilePresent([]).map(({ ruleId }) => ruleId)).toEqual([
    'journey-profile-present',
  ]);
});

test.each([
  ['one JourneyProfile', [document('jp.xml', 1), document('sp.xml', 0)]],
  ['two JourneyProfiles in one document', [document('reply.xml', 2)]],
  ['JourneyProfiles in two documents', [document('a.xml', 1), document('b.xml', 1)]],
])('a Journey file set with %s gives no warning', (_, journeyFileSet) => {
  expect(checkJourneyProfilePresent(journeyFileSet)).toEqual([]);
});
