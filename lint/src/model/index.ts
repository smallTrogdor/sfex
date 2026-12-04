export type { DocumentSet, LintDocument } from './document';
export type {
  AcceptedRootDiagnostic,
  Diagnostic,
  JourneyProfilePresentDiagnostic,
  ProfileVersionIntegerDiagnostic,
  SchemaValidationDiagnostic,
  SegmentProfileReferenceMatchDiagnostic,
  SegmentProfileReferencedDiagnostic,
  WellFormednessDiagnostic,
} from './diagnostic';
export type { RootElement, SchemaFinding, WellFormednessFinding } from './finding';
export {
  isIntegerVersion,
  type DocumentFacts,
  type Journey,
  type JourneyDocument,
  type ProfileIdentification,
  type ResolvedSegmentProfileReferences,
  type SegmentProfile,
  type SegmentProfileReference,
} from './journey';
export { describeVersion, listVersions, matchesSegmentProfile } from './segment-profile-match';
