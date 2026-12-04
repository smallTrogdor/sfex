import {
  describeVersion,
  listVersions,
  matchesSegmentProfile,
  type Journey,
  type SegmentProfile,
  type SegmentProfileReference,
  type SegmentProfileReferencedDiagnostic,
} from '../../model';

function diagnosticFor(
  key: string,
  profile: SegmentProfile,
  otherVersions: readonly SegmentProfileReference[],
): SegmentProfileReferencedDiagnostic {
  const { id, line, path } = profile;
  const version = describeVersion(profile);
  const noMatch = `No SegmentProfileReference in the Journey matches the SegmentProfile '${id}' with ${version}.`;
  const fields = {
    key,
    ruleId: 'segment-profile-referenced',
    severity: 'warning',
    line,
    path,
  } as const;
  if (otherVersions.length === 0) {
    return {
      ...fields,
      message: noMatch,
      hint: `Add a SegmentProfileReference to '${id}' with ${version} to a JourneyProfile, or remove the SegmentProfile from the Journey.`,
    };
  }
  return {
    ...fields,
    message: `${noMatch} The Journey references '${id}' ${listVersions(otherVersions)}.`,
    hint: 'Change SP_VersionMajor and SP_VersionMinor of the SegmentProfile or of the reference so that they match, or remove the SegmentProfile from the Journey.',
  };
}

/**
 * Runs the domain rule `segment-profile-referenced` on the Journey. Returns one warning per
 * SegmentProfile that no SegmentProfileReference in any JourneyProfile of the Journey matches.
 */
export function checkSegmentProfileReferenced(
  journey: Journey,
): SegmentProfileReferencedDiagnostic[] {
  const references: SegmentProfileReference[] = journey.flatMap(
    ({ segmentProfileReferences }) => segmentProfileReferences,
  );
  const diagnostics: SegmentProfileReferencedDiagnostic[] = [];
  for (const { key, segmentProfiles } of journey) {
    for (const profile of segmentProfiles) {
      if (!references.some((reference) => matchesSegmentProfile(reference, profile))) {
        const otherVersions = references.filter(({ id }) => id === profile.id);
        diagnostics.push(diagnosticFor(key, profile, otherVersions));
      }
    }
  }
  return diagnostics;
}
