import {
  isIntegerVersion,
  type Journey,
  type ProfileIdentification,
  type ResolvedSegmentProfileReferences,
  type SegmentProfile,
  type SegmentProfileReference,
  type SegmentProfileReferenceMatchDiagnostic,
} from '../../model';

/**
 * Whether two versions are equal. Two integers compare as integers, so `01` equals `1`. Any other
 * version compares as text, and `profile-version-integer` reports it. An absent version equals
 * only an absent version.
 */
function sameVersion(first: string | undefined, second: string | undefined): boolean {
  if (first === undefined || second === undefined) {
    return first === second;
  }
  if (isIntegerVersion(first) && isIntegerVersion(second)) {
    return first.replace(/^0+(?=.)/, '') === second.replace(/^0+(?=.)/, '');
  }
  return first === second;
}

function matches(reference: SegmentProfileReference, profile: SegmentProfile): boolean {
  return (
    profile.id === reference.id &&
    sameVersion(profile.versionMajor, reference.versionMajor) &&
    sameVersion(profile.versionMinor, reference.versionMinor)
  );
}

/** Describes a version as the file writes it, such as "major version 2 and no minor version". */
function describeVersion({ versionMajor, versionMinor }: ProfileIdentification): string {
  const minor = versionMinor === undefined ? 'no minor version' : `minor version ${versionMinor}`;
  return `major version ${versionMajor} and ${minor}`;
}

/**
 * Orders versions by major and then minor version, with numbers by their value. A version without
 * a minor version comes before the same major version with one.
 */
function byVersion(first: ProfileIdentification, second: ProfileIdentification): number {
  const compare = (a: string, b: string): number => a.localeCompare(b, 'en', { numeric: true });
  return (
    compare(first.versionMajor, second.versionMajor) ||
    compare(first.versionMinor ?? '', second.versionMinor ?? '')
  );
}

/** Lists versions as "with A, with B, and with C", each version once. */
function listVersions(profiles: readonly SegmentProfile[]): string {
  const versions = [
    ...new Set([...profiles].sort(byVersion).map((profile) => `with ${describeVersion(profile)}`)),
  ];
  const last = versions.pop();
  return versions.length === 0 ? `${last}` : `${versions.join(', ')}, and ${last}`;
}

function diagnosticFor(
  key: string,
  reference: SegmentProfileReference,
  otherVersions: readonly SegmentProfile[],
): SegmentProfileReferenceMatchDiagnostic {
  const { id, line, path } = reference;
  const version = describeVersion(reference);
  const noMatch = `The SegmentProfileReference to '${id}' with ${version} matches no SegmentProfile in the Journey.`;
  const fields = {
    key,
    ruleId: 'segment-profile-reference-match',
    severity: 'error',
    line,
    path,
  } as const;
  if (otherVersions.length === 0) {
    return {
      ...fields,
      message: noMatch,
      hint: `Add the SegmentProfile '${id}' with ${version} to the Journey, or correct SP_ID, SP_VersionMajor or SP_VersionMinor of the reference.`,
    };
  }
  return {
    ...fields,
    message: `${noMatch} The Journey has '${id}' ${listVersions(otherVersions)}.`,
    hint: `Change SP_VersionMajor and SP_VersionMinor of the reference to a version the Journey has, or add the SegmentProfile '${id}' with ${version}.`,
  };
}

/**
 * Runs the domain rule `segment-profile-reference-match` on the Journey. Returns one diagnostic
 * per SegmentProfileReference that matches no SegmentProfile, and the SegmentProfile that each
 * other reference matches.
 */
export function checkSegmentProfileReferenceMatch(journey: Journey): {
  readonly diagnostics: SegmentProfileReferenceMatchDiagnostic[];
  readonly resolved: ResolvedSegmentProfileReferences;
} {
  const profiles: SegmentProfile[] = journey.flatMap(({ segmentProfiles }) => segmentProfiles);
  const diagnostics: SegmentProfileReferenceMatchDiagnostic[] = [];
  const resolved = new Map<SegmentProfileReference, SegmentProfile>();
  for (const { key, segmentProfileReferences } of journey) {
    for (const reference of segmentProfileReferences) {
      const match = profiles.find((profile) => matches(reference, profile));
      if (match === undefined) {
        const otherVersions = profiles.filter(({ id }) => id === reference.id);
        diagnostics.push(diagnosticFor(key, reference, otherVersions));
      } else {
        resolved.set(reference, match);
      }
    }
  }
  return { diagnostics, resolved };
}
