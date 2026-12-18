import {
  isIntegerVersion,
  type Identification,
  type SegmentProfile,
  type SegmentProfileReference,
} from './journey-file-set';

/**
 * Whether two versions are equal. Two integers compare as integers, so `01` equals `1`. Any other
 * version compares as text, and `version-integer` reports it. An absent version equals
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

/**
 * Whether a SegmentProfileReference matches a SegmentProfile: both have the same `SP_ID` and the
 * same versions. `SP_Zone` is not part of the match.
 */
export function matchesSegmentProfile(
  reference: SegmentProfileReference,
  segmentProfile: SegmentProfile,
): boolean {
  return (
    segmentProfile.id === reference.id &&
    sameVersion(segmentProfile.versionMajor, reference.versionMajor) &&
    sameVersion(segmentProfile.versionMinor, reference.versionMinor)
  );
}

/** Describes a version as the file writes it, such as "major version 2 and no minor version". */
export function describeVersion({ versionMajor, versionMinor }: Identification): string {
  const minor = versionMinor === undefined ? 'no minor version' : `minor version ${versionMinor}`;
  return `major version ${versionMajor} and ${minor}`;
}

/**
 * Orders versions by major and then minor version, with numbers by their value. A version without
 * a minor version comes before the same major version with one.
 */
function byVersion(first: Identification, second: Identification): number {
  const compare = (a: string, b: string): number => a.localeCompare(b, 'en', { numeric: true });
  return (
    compare(first.versionMajor, second.versionMajor) ||
    compare(first.versionMinor ?? '', second.versionMinor ?? '')
  );
}

/** Lists the versions of the elements as "with A, with B, and with C", each version once. */
export function listVersions(elements: readonly Identification[]): string {
  const versions = [
    ...new Set([...elements].sort(byVersion).map((element) => `with ${describeVersion(element)}`)),
  ];
  const last = versions.pop();
  return versions.length === 0 ? `${last}` : `${versions.join(', ')}, and ${last}`;
}
