// PROTOTYPE (prototype/xml-projection): rows of the Journey view and the Segment view.

export const STOP_SKIP_PASS_VALUES = [
  'Stopping_Point',
  'Skipped_Stopping_Point',
  'Passing_Point',
] as const;

export type StopSkipPass = (typeof STOP_SKIP_PASS_VALUES)[number];

export const SIGNAL_FUNCTIONS = [
  'entry',
  'exit',
  'intermediate',
  'advance',
  'block',
  'protection',
  'trainProtection',
  'groupMain',
  'groupIntermediate',
  'groupMainAndIntermediate',
  'standAloneIndicator',
  'trainDestinationOnlySignal',
  'intermediateExitSignal',
  'entryAndExit',
  'entryAndBlock',
  'further',
  'lxProtectionSignal',
  'distantOrRepeater',
  'laneChange',
] as const;

/** Where a row sits in the journey. */
export interface RowPosition {
  /** Position of the SegmentProfileReference in the JourneyProfile. */
  readonly segmentIndex: number;
  /** Metres from the start of the SegmentProfile. */
  readonly location: number;
  /** Position of the element among the SP_Points children, to break ties. */
  readonly documentOrder: number;
}

export interface ServicePointRow extends RowPosition {
  readonly kind: 'servicePoint';
  readonly key: string;
  readonly segmentProfileId: string;
  readonly timingPointId: string;
  readonly name?: string;
  readonly abbreviation?: string;
  readonly countryCode?: string;
  readonly primaryCode?: string;
  readonly stopSkipPass?: string;
}

export interface SignalRow extends RowPosition {
  readonly kind: 'signal';
  readonly key: string;
  readonly segmentProfileId: string;
  readonly physicalId: string;
  readonly functions: readonly string[];
}

export type JourneyRow = ServicePointRow | SignalRow;

export interface SegmentBox {
  readonly segmentIndex: number;
  readonly segmentProfileId: string;
  readonly name?: string;
  readonly length: number;
  readonly rows: readonly JourneyRow[];
}

export interface ServicePointChanges {
  readonly name: string;
  readonly abbreviation: string;
  readonly countryCode: string;
  readonly primaryCode: string;
  readonly stopSkipPass: StopSkipPass;
}
