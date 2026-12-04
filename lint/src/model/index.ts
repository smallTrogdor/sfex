export type { DocumentSet, LintDocument } from './document';
export type {
  AcceptedRootDiagnostic,
  Diagnostic,
  ProfileVersionIntegerDiagnostic,
  SchemaValidationDiagnostic,
  SegmentProfileReferenceMatchDiagnostic,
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
  type TrainCharacteristics,
  type TrainCharacteristicsRef,
} from './journey';
