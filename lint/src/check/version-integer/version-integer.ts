import {
  isIntegerVersion,
  type DocumentFacts,
  type JourneyFileSet,
  type Identification,
  type VersionIntegerDiagnostic,
} from '../../model';

/** The elements with a version, with the prefix of their version attributes and their wording. */
const ELEMENTS: readonly {
  readonly facts: Exclude<keyof DocumentFacts, 'journeyProfiles'>;
  readonly prefix: 'SP' | 'TC';
  readonly describe: (id: string) => string;
}[] = [
  { facts: 'segmentProfiles', prefix: 'SP', describe: (id) => `SegmentProfile '${id}'` },
  {
    facts: 'segmentProfileReferences',
    prefix: 'SP',
    describe: (id) => `the SegmentProfileReference to '${id}'`,
  },
  { facts: 'trainCharacteristics', prefix: 'TC', describe: (id) => `TrainCharacteristics '${id}'` },
  {
    facts: 'trainCharacteristicsRefs',
    prefix: 'TC',
    describe: (id) => `the TrainCharacteristicsRef to '${id}'`,
  },
];

/**
 * Runs the domain rule `version-integer` on the Journey file set. Returns one diagnostic per
 * version attribute of a SegmentProfile, SegmentProfileReference, TrainCharacteristics or
 * TrainCharacteristicsRef whose value is not an integer.
 */
export function checkVersionInteger(journeyFileSet: JourneyFileSet): VersionIntegerDiagnostic[] {
  const diagnostics: VersionIntegerDiagnostic[] = [];
  for (const document of journeyFileSet) {
    for (const { facts, prefix, describe } of ELEMENTS) {
      for (const element of document[facts]) {
        const { id, line, path, versionMajor, versionMinor }: Identification = element;
        const versions = [
          [`${prefix}_VersionMajor`, versionMajor],
          [`${prefix}_VersionMinor`, versionMinor],
        ] as const;
        for (const [attribute, value] of versions) {
          if (value !== undefined && !isIntegerVersion(value)) {
            diagnostics.push({
              key: document.key,
              ruleId: 'version-integer',
              severity: 'error',
              message: `${attribute} '${value}' of ${describe(id)} is not an integer.`,
              line,
              path,
              hint: `Write ${attribute} as digits only, such as 2.`,
            });
          }
        }
      }
    }
  }
  return diagnostics;
}
