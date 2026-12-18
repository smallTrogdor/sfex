import { expect, test } from 'vitest';
import type { KeyedDocumentFacts, SegmentProfile, SegmentProfileReference } from '../../model';
import { checkSegmentProfileReferenced } from './segment-profile-referenced';

function segmentProfile(
  id: string,
  versionMajor: string,
  versionMinor?: string,
  path = '/SegmentProfile',
): SegmentProfile {
  return {
    id,
    versionMajor,
    ...(versionMinor === undefined ? {} : { versionMinor }),
    line: 2,
    path,
    timingPoints: [],
    signals: [],
  };
}

function reference(
  id: string,
  versionMajor: string,
  versionMinor?: string,
): SegmentProfileReference {
  return {
    id,
    versionMajor,
    ...(versionMinor === undefined ? {} : { versionMinor }),
    line: 5,
    path: '/JourneyProfile/SegmentProfileReference',
    timingPointConstraints: [],
  };
}

function document(
  key: string,
  facts: Partial<Omit<KeyedDocumentFacts, 'key'>>,
): KeyedDocumentFacts {
  return {
    key,
    journeyProfiles: 0,
    segmentProfiles: [],
    segmentProfileReferences: [],
    trainCharacteristics: [],
    trainCharacteristicsRefs: [],
    ...facts,
  };
}

const journeyProfile = (...references: SegmentProfileReference[]): KeyedDocumentFacts =>
  document('jp.xml', { journeyProfiles: 1, segmentProfileReferences: references });

const segmentProfiles = (...elements: SegmentProfile[]): KeyedDocumentFacts =>
  document('sp.xml', { segmentProfiles: elements });

test('a SegmentProfile that no reference matches gives one warning on the SegmentProfile', () => {
  const diagnostics = checkSegmentProfileReferenced([
    journeyProfile(reference('SP_B', '2', '1')),
    segmentProfiles(segmentProfile('SP_A', '2', '1')),
  ]);

  expect(diagnostics).toEqual([
    {
      key: 'sp.xml',
      ruleId: 'segment-profile-referenced',
      severity: 'warning',
      message:
        "No SegmentProfileReference in the Journey matches the SegmentProfile 'SP_A' with major version 2 and minor version 1.",
      line: 2,
      path: '/SegmentProfile',
      hint: "Add a SegmentProfileReference to 'SP_A' with major version 2 and minor version 1 to a JourneyProfile, or remove the SegmentProfile from the Journey.",
    },
  ]);
});

test('a SegmentProfile that a reference matches gives no warning', () => {
  const diagnostics = checkSegmentProfileReferenced([
    journeyProfile(reference('SP_A', '2', '1')),
    segmentProfiles(segmentProfile('SP_A', '2', '1')),
  ]);

  expect(diagnostics).toEqual([]);
});

test.each([
  ['the major version', reference('SP_A', '01'), segmentProfile('SP_A', '1')],
  ['the minor version', reference('SP_A', '2', '0003'), segmentProfile('SP_A', '2', '3')],
])('the versions compare as integers, in %s', (_, ofReference, ofSegmentProfile) => {
  const diagnostics = checkSegmentProfileReferenced([
    journeyProfile(ofReference),
    segmentProfiles(ofSegmentProfile),
  ]);

  expect(diagnostics).toEqual([]);
});

test.each([
  ['the SegmentProfile has minor version 0 and the reference none', '0', undefined],
  ['the reference has minor version 0 and the SegmentProfile none', undefined, '0'],
])('an absent minor version matches only an absent one: %s', (_, ofSegmentProfile, ofReference) => {
  const diagnostics = checkSegmentProfileReferenced([
    journeyProfile(reference('SP_A', '2', ofReference)),
    segmentProfiles(segmentProfile('SP_A', '2', ofSegmentProfile)),
  ]);

  expect(diagnostics.map(({ ruleId }) => ruleId)).toEqual(['segment-profile-referenced']);
});

test('a reference from any document of the Journey file set counts', () => {
  const diagnostics = checkSegmentProfileReferenced([
    journeyProfile(reference('SP_A', '1')),
    document('reply.xml', {
      journeyProfiles: 2,
      segmentProfileReferences: [reference('SP_B', '1')],
    }),
    segmentProfiles(segmentProfile('SP_A', '1'), segmentProfile('SP_B', '1')),
  ]);

  expect(diagnostics).toEqual([]);
});

test('two SegmentProfiles with the same id and versions both count as referenced', () => {
  const diagnostics = checkSegmentProfileReferenced([
    journeyProfile(reference('SP_A', '1')),
    segmentProfiles(segmentProfile('SP_A', '1')),
    document('copy.xml', { segmentProfiles: [segmentProfile('SP_A', '1')] }),
  ]);

  expect(diagnostics).toEqual([]);
});

test('each SegmentProfile gets a warning when the Journey file set has no JourneyProfile', () => {
  const diagnostics = checkSegmentProfileReferenced([
    segmentProfiles(
      segmentProfile('SP_A', '1', undefined, '/SegmentProfile[1]'),
      segmentProfile('SP_B', '1', undefined, '/SegmentProfile[2]'),
    ),
  ]);

  expect(diagnostics.map(({ path }) => path)).toEqual(['/SegmentProfile[1]', '/SegmentProfile[2]']);
});

test('a SegmentProfile whose id the Journey file set references only in other versions names every referenced version', () => {
  const diagnostics = checkSegmentProfileReferenced([
    journeyProfile(
      reference('SP_A', '3'),
      reference('SP_A', '2', '0'),
      reference('SP_B', '2', '1'),
    ),
    document('other.jp.xml', {
      journeyProfiles: 1,
      segmentProfileReferences: [reference('SP_A', '2', '0')],
    }),
    segmentProfiles(segmentProfile('SP_A', '2', '1')),
  ]);

  expect(diagnostics.map(({ message, hint }) => ({ message, hint }))).toEqual([
    {
      message:
        "No SegmentProfileReference in the Journey matches the SegmentProfile 'SP_A' with major version 2 and minor version 1. The Journey references 'SP_A' with major version 2 and minor version 0, and with major version 3 and no minor version.",
      hint: 'Change SP_VersionMajor and SP_VersionMinor of the SegmentProfile or of the reference so that they match, or remove the SegmentProfile from the Journey.',
    },
  ]);
});
