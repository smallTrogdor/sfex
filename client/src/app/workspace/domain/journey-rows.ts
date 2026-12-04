/** Where a row sits in the Journey. */
export interface JourneyPosition {
  /** Position of the SegmentProfileReference in the JourneyProfile. */
  readonly segmentIndex: number;
  /** Metres from the start of the SegmentProfile. */
  readonly location: number;
  /** Position of the element among the `SP_Points` children, to break ties. */
  readonly documentOrder: number;
}

export interface ServicePointRow extends JourneyPosition {
  readonly kind: 'servicePoint';
  readonly key: string;
  readonly segmentProfileId: string;
  readonly timingPointId: string;
  readonly name?: string;
  readonly abbreviation?: string;
  readonly countryCode?: string;
  readonly primaryLocationCode?: string;
  /** The `TP_StopSkipPass` of the JourneyProfile constraint. */
  readonly stopSkipPass?: string;
}

export interface SignalRow extends JourneyPosition {
  readonly kind: 'signal';
  readonly key: string;
  readonly segmentProfileId: string;
  /** The `visualIdentifier` of the Signal, not its physical signal id. */
  readonly signalName?: string;
  readonly functions: readonly string[];
}

export type JourneyRow = ServicePointRow | SignalRow;
