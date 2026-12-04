export {
  ReferenceInUseError,
  WorkspaceStore,
  WorkspaceStoreNotFoundError,
} from './workspace-store';
export {
  SferaXmlParseError,
  classifySferaXml,
  parseJourneyProfile,
  parseSegmentProfile,
  parseTrainCharacteristics,
  serializeJourneyProfile,
  serializeSegmentProfile,
  serializeTrainCharacteristics,
} from './sfera-xml';
export {
  LintRunner,
  validateExportSnapshot,
  type LintItem,
  type LintLocation,
  type LintSeverity,
} from './lint-runner';
export {
  FixtureStore,
  FixtureStoreNotFoundError,
  SegmentReferencesPointError,
  type NewTimelinePoint,
  type TimelinePointPatch,
  type TimelineSegmentPatch,
} from './fixture-store';
export {
  decodeNspEnvelope,
  decodeXmlString,
  encodeFixtureEntry,
  encodeXmlString,
  nspCodecRows,
  type DecodedNsp,
  type NspCodecRow,
  type NspEncodeContext,
  type NspEnvelopeKind,
} from './sfera-nsp-codec';
export { ProjectionError, projectFixtureToSfera, type ProjectedSfera } from './sfera-projection';
export {
  reverseProjectSferaToFixture,
  summariseWarnings,
  type ReverseProjectionReason,
  type ReverseProjectionResult,
  type ReverseProjectionWarning,
} from './sfera-reverse-projection';
export {
  FixtureValidator,
  validateFixture,
  type FixtureDiagnostic,
  type FixtureDiagnosticCode,
  type FixtureDiagnosticSeverity,
} from './fixture-validator';
export { EditorModeService, type EditorMode } from './editor-mode';
