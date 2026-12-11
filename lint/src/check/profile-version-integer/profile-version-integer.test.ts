import { expect, test } from 'vitest';
import type {
  DocumentFacts,
  JourneyDocument,
  SegmentProfile,
  SegmentProfileReference,
} from '../../model';
import { checkProfileVersionInteger } from './profile-version-integer';

const NOT_INTEGERS = ['2.1', '-1', '+1', ' 1', 'a', ''];

/** An identification that fits each of the four kinds of element with a version. */
function identification(
  versionMajor: string,
  versionMinor?: string,
): SegmentProfile & SegmentProfileReference {
  return {
    id: 'ID_A',
    versionMajor,
    ...(versionMinor === undefined ? {} : { versionMinor }),
    line: 7,
    path: '/Element',
    timingPoints: [],
    signals: [],
    timingPointConstraints: [],
  };
}

function document(facts: Partial<DocumentFacts>): JourneyDocument {
  return {
    key: 'a.xml',
    journeyProfiles: 0,
    segmentProfiles: [],
    segmentProfileReferences: [],
    trainCharacteristics: [],
    trainCharacteristicsRefs: [],
    ...facts,
  };
}

const ELEMENTS = [
  ['segmentProfiles', 'SP', "of SegmentProfile 'ID_A'"],
  ['segmentProfileReferences', 'SP', "of the SegmentProfileReference to 'ID_A'"],
  ['trainCharacteristics', 'TC', "of TrainCharacteristics 'ID_A'"],
  ['trainCharacteristicsRefs', 'TC', "of the TrainCharacteristicsRef to 'ID_A'"],
] as const;

const CASES = ELEMENTS.flatMap(([facts, prefix, element]) =>
  NOT_INTEGERS.flatMap((value) => [
    { facts, attribute: `${prefix}_VersionMajor`, element, value, major: value, minor: '1' },
    { facts, attribute: `${prefix}_VersionMinor`, element, value, major: '1', minor: value },
  ]),
);

test.each(CASES)(
  "$attribute '$value' $element gives one diagnostic on the element",
  ({ facts, attribute, element, value, major, minor }) => {
    const diagnostics = checkProfileVersionInteger([
      document({ [facts]: [identification(major, minor)] }),
    ]);

    expect(diagnostics).toEqual([
      {
        key: 'a.xml',
        ruleId: 'profile-version-integer',
        severity: 'error',
        message: `${attribute} '${value}' ${element} is not an integer.`,
        line: 7,
        path: '/Element',
        hint: `Write ${attribute} as digits only, such as 2.`,
      },
    ]);
  },
);

test('integer versions and an absent minor version give no diagnostic', () => {
  const diagnostics = checkProfileVersionInteger([
    document({
      segmentProfiles: [identification('1', '0')],
      segmentProfileReferences: [identification('01')],
      trainCharacteristics: [identification('0', '12')],
      trainCharacteristicsRefs: [identification('3')],
    }),
  ]);

  expect(diagnostics).toEqual([]);
});

test('an element with two versions that are not integers gives a diagnostic for each', () => {
  const diagnostics = checkProfileVersionInteger([
    document({ segmentProfiles: [identification('a', 'b')] }),
  ]);

  expect(diagnostics.map(({ message }) => message)).toEqual([
    "SP_VersionMajor 'a' of SegmentProfile 'ID_A' is not an integer.",
    "SP_VersionMinor 'b' of SegmentProfile 'ID_A' is not an integer.",
  ]);
});
