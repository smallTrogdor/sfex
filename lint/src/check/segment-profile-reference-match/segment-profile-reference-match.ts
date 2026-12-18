import {
  describeVersion,
  listVersions,
  matchesSegmentProfile,
  type JourneyFileSet,
  type ResolvedSegmentProfileReferences,
  type SegmentProfile,
  type SegmentProfileReference,
  type SegmentProfileReferenceMatchDiagnostic,
} from '../../model';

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
 * Runs the domain rule `segment-profile-reference-match` on the Journey file set. Returns one
 * diagnostic per SegmentProfileReference that matches no SegmentProfile, and the SegmentProfile
 * that each other reference matches.
 */
export function checkSegmentProfileReferenceMatch(journeyFileSet: JourneyFileSet): {
  readonly diagnostics: SegmentProfileReferenceMatchDiagnostic[];
  readonly resolved: ResolvedSegmentProfileReferences;
} {
  const segmentProfiles: SegmentProfile[] = journeyFileSet.flatMap(
    (document) => document.segmentProfiles,
  );
  const diagnostics: SegmentProfileReferenceMatchDiagnostic[] = [];
  const resolved = new Map<SegmentProfileReference, SegmentProfile>();
  for (const { key, segmentProfileReferences } of journeyFileSet) {
    for (const reference of segmentProfileReferences) {
      const match = segmentProfiles.find((segmentProfile) =>
        matchesSegmentProfile(reference, segmentProfile),
      );
      if (match === undefined) {
        const otherVersions = segmentProfiles.filter(({ id }) => id === reference.id);
        diagnostics.push(diagnosticFor(key, reference, otherVersions));
      } else {
        resolved.set(reference, match);
      }
    }
  }
  return { diagnostics, resolved };
}
