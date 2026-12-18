import { expect, test } from 'vitest';
import type { KeyedDocumentFacts, SegmentProfile, SegmentProfileReference } from '../../model';
import { checkSegmentProfileReferenceMatch } from './segment-profile-reference-match';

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
  path = '/JourneyProfile/SegmentProfileReference',
): SegmentProfileReference {
  return {
    id,
    versionMajor,
    ...(versionMinor === undefined ? {} : { versionMinor }),
    line: 5,
    path,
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
  document('jp.xml', { segmentProfileReferences: references });

const segmentProfiles = (...elements: SegmentProfile[]): KeyedDocumentFacts =>
  document('sp.xml', { segmentProfiles: elements });

test('a reference to a SegmentProfile that the Journey file set does not have gives one diagnostic on the reference', () => {
  const { diagnostics } = checkSegmentProfileReferenceMatch([
    journeyProfile(reference('SP_A', '2', '1')),
    segmentProfiles(segmentProfile('SP_B', '2', '1')),
  ]);

  expect(diagnostics).toEqual([
    {
      key: 'jp.xml',
      ruleId: 'segment-profile-reference-match',
      severity: 'error',
      message:
        "The SegmentProfileReference to 'SP_A' with major version 2 and minor version 1 matches no SegmentProfile in the Journey.",
      line: 5,
      path: '/JourneyProfile/SegmentProfileReference',
      hint: "Add the SegmentProfile 'SP_A' with major version 2 and minor version 1 to the Journey, or correct SP_ID, SP_VersionMajor or SP_VersionMinor of the reference.",
    },
  ]);
});

test.each([
  ['the major version', reference('SP_A', '01'), segmentProfile('SP_A', '1')],
  ['the minor version', reference('SP_A', '2', '0003'), segmentProfile('SP_A', '2', '3')],
  [
    'both versions with leading zeros on both sides',
    reference('SP_A', '002', '01'),
    segmentProfile('SP_A', '2', '001'),
  ],
])('the versions compare as integers, in %s', (_, ofReference, ofSegmentProfile) => {
  const { diagnostics } = checkSegmentProfileReferenceMatch([
    journeyProfile(ofReference),
    segmentProfiles(ofSegmentProfile),
  ]);

  expect(diagnostics).toEqual([]);
});

test('a reference without a minor version does not match a SegmentProfile with minor version 0', () => {
  const { diagnostics } = checkSegmentProfileReferenceMatch([
    journeyProfile(reference('SP_A', '2')),
    segmentProfiles(segmentProfile('SP_A', '2', '0')),
  ]);

  expect(diagnostics.map(({ ruleId }) => ruleId)).toEqual(['segment-profile-reference-match']);
});

test('a version that is not an integer matches the same text and nothing else', () => {
  const { diagnostics } = checkSegmentProfileReferenceMatch([
    journeyProfile(
      reference('SP_A', 'a', undefined, '/JourneyProfile/SegmentProfileReference[1]'),
      reference('SP_B', '2.1', undefined, '/JourneyProfile/SegmentProfileReference[2]'),
    ),
    segmentProfiles(segmentProfile('SP_A', 'a'), segmentProfile('SP_B', '2.10')),
  ]);

  expect(diagnostics.map(({ path }) => path)).toEqual([
    '/JourneyProfile/SegmentProfileReference[2]',
  ]);
});

test('a reference to a SegmentProfile that the Journey file set has only in other versions names every version that the Journey file set has', () => {
  const { diagnostics } = checkSegmentProfileReferenceMatch([
    journeyProfile(reference('SP_A', '2', '1')),
    segmentProfiles(
      segmentProfile('SP_A', '3'),
      segmentProfile('SP_A', '2', '0'),
      segmentProfile('SP_B', '2', '1'),
    ),
    document('other.xml', { segmentProfiles: [segmentProfile('SP_A', '2', '0')] }),
  ]);

  expect(diagnostics.map(({ message, hint }) => ({ message, hint }))).toEqual([
    {
      message:
        "The SegmentProfileReference to 'SP_A' with major version 2 and minor version 1 matches no SegmentProfile in the Journey. The Journey has 'SP_A' with major version 2 and minor version 0, and with major version 3 and no minor version.",
      hint: "Change SP_VersionMajor and SP_VersionMinor of the reference to a version the Journey has, or add the SegmentProfile 'SP_A' with major version 2 and minor version 1.",
    },
  ]);
});

test('the versions that the Journey file set has are in the same order whatever the order of the documents', () => {
  const first = document('a.xml', { segmentProfiles: [segmentProfile('SP_A', '10')] });
  const second = document('b.xml', { segmentProfiles: [segmentProfile('SP_A', '9', '1')] });
  const jp = journeyProfile(reference('SP_A', '1'));

  const forward = checkSegmentProfileReferenceMatch([jp, first, second]).diagnostics;
  const backward = checkSegmentProfileReferenceMatch([second, first, jp]).diagnostics;

  expect(forward[0]?.message).toContain(
    "The Journey has 'SP_A' with major version 9 and minor version 1, and with major version 10 and no minor version.",
  );
  expect(backward).toEqual(forward);
});

test('one other version is named without a list', () => {
  const { diagnostics } = checkSegmentProfileReferenceMatch([
    journeyProfile(reference('SP_A', '2')),
    segmentProfiles(segmentProfile('SP_A', '1')),
  ]);

  expect(diagnostics[0]?.message).toMatch(
    / The Journey has 'SP_A' with major version 1 and no minor version\.$/,
  );
});

test('the references of every JourneyProfile in the Journey file set are checked against the SegmentProfiles of every document', () => {
  const payload = '/SFERA_G2B_ReplyMessage/G2B_ReplyPayload';
  const found = reference(
    'SP_A',
    '1',
    undefined,
    `${payload}/JourneyProfile[1]/SegmentProfileReference`,
  );
  const missing = reference(
    'SP_C',
    '1',
    undefined,
    `${payload}/JourneyProfile[2]/SegmentProfileReference`,
  );
  const elsewhere = reference('SP_B', '1');

  const { diagnostics, resolved } = checkSegmentProfileReferenceMatch([
    document('reply.xml', {
      segmentProfileReferences: [found, missing],
      segmentProfiles: [segmentProfile('SP_A', '1')],
    }),
    journeyProfile(elsewhere),
    segmentProfiles(segmentProfile('SP_B', '1')),
  ]);

  expect(diagnostics.map(({ key, path }) => [key, path])).toEqual([
    ['reply.xml', `${payload}/JourneyProfile[2]/SegmentProfileReference`],
  ]);
  expect([...resolved].map(([ref, sp]) => [ref.id, sp.id])).toEqual([
    ['SP_A', 'SP_A'],
    ['SP_B', 'SP_B'],
  ]);
  expect(resolved.has(missing)).toBe(false);
});

test('a Journey file set without a JourneyProfile gives no diagnostic', () => {
  expect(
    checkSegmentProfileReferenceMatch([segmentProfiles(segmentProfile('SP_A', '1'))]).diagnostics,
  ).toEqual([]);
});
