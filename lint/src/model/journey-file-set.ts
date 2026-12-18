/*
 * The facts that the domain rules read. The engine extracts them from each document, and the shell
 * puts the facts of all documents together into the Journey file set, which the root glossary
 * defines.
 */

/**
 * The id and the version that identify a SegmentProfile or a TrainCharacteristics, as the file
 * writes them, and where the element is in its document.
 */
export interface Identification {
  /** The value of `SP_ID` or `TC_ID`. */
  readonly id: string;
  /** The value of `SP_VersionMajor` or `TC_VersionMajor`. */
  readonly versionMajor: string;
  /** The value of `SP_VersionMinor` or `TC_VersionMinor`, absent when the element has none. */
  readonly versionMinor?: string;
  /** The line where the start tag of the element ends, starting at 1. */
  readonly line: number;
  /** The path of the element in the form that the engine writes in a schema finding. */
  readonly path: string;
}

/** A TimingPoint in the `SP_Points` of a SegmentProfile. */
export interface TimingPoint {
  /** The value of `TP_ID`. */
  readonly id: string;
  /** The line where the start tag of the TimingPoint ends, starting at 1. */
  readonly line: number;
  /** The path of the TimingPoint in the form that the engine writes in a schema finding. */
  readonly path: string;
}

/** A Signal in the `SP_Points` of a SegmentProfile. */
export interface Signal {
  /** The value of `signal_ID_Physical` of its `Signal_ID`. */
  readonly physicalId: string;
  /** The line where the start tag of the Signal ends, starting at 1. */
  readonly line: number;
  /** The path of the Signal in the form that the engine writes in a schema finding. */
  readonly path: string;
}

/** A TimingPointConstraints of a SegmentProfileReference that names its TimingPoint by `TP_ID`. */
export interface TimingPointConstraints {
  /** The value of `TP_ID` of its `TP_ID_Reference`. */
  readonly timingPointId: string;
  /** The line where the start tag of the TimingPointConstraints ends, starting at 1. */
  readonly line: number;
  /** The path of the TimingPointConstraints in the form that the engine writes in a schema finding. */
  readonly path: string;
}

/** A SegmentProfile, as a BareSourceFile or inside a SFERA message. */
export interface SegmentProfile extends Identification {
  /** The TimingPoints with a `TP_ID`, in document order. */
  readonly timingPoints: readonly TimingPoint[];
  /** The Signals with a `signal_ID_Physical`, in document order. */
  readonly signals: readonly Signal[];
}

/** A SegmentProfileReference inside a JourneyProfile, also inside an AlternativeItinerary. */
export interface SegmentProfileReference extends Identification {
  /**
   * The TimingPointConstraints with a `TP_ID_Reference`, in document order. A constraint on a
   * TimingPointZone is not among them.
   */
  readonly timingPointConstraints: readonly TimingPointConstraints[];
}

/** A TrainCharacteristics, as a BareSourceFile or inside a SFERA message. */
export type TrainCharacteristics = Identification;

/** A TrainCharacteristicsRef inside a SegmentProfileReference. */
export type TrainCharacteristicsRef = Identification;

/** The facts that the engine extracts from one document. */
export interface DocumentFacts {
  /** The number of JourneyProfile elements in the document. */
  readonly journeyProfiles: number;
  readonly segmentProfiles: readonly SegmentProfile[];
  readonly segmentProfileReferences: readonly SegmentProfileReference[];
  readonly trainCharacteristics: readonly TrainCharacteristics[];
  readonly trainCharacteristicsRefs: readonly TrainCharacteristicsRef[];
}

/** The facts of one document of the Journey file set, with the key of that document. */
export interface KeyedDocumentFacts extends DocumentFacts {
  readonly key: string;
}

/**
 * The facts of every document that is well-formed and has an AcceptedRoot, also when schema
 * validation reports problems in it. The order carries no meaning.
 */
export type JourneyFileSet = readonly KeyedDocumentFacts[];

/**
 * What `segment-profile-reference-match` establishes: the SegmentProfile that each resolved
 * SegmentProfileReference matches. A reference that matches no SegmentProfile has no entry, and
 * the rules that depend on this result skip it.
 */
export type ResolvedSegmentProfileReferences = ReadonlyMap<SegmentProfileReference, SegmentProfile>;

/** Whether a version is an integer, which is ASCII digits only. */
export function isIntegerVersion(version: string): boolean {
  return /^[0-9]+$/.test(version);
}
