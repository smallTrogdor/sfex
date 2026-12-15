import type { ServicePointTimes } from './service-point-times';
import type { StopType } from './stop-type';

/** Where a JourneyPoint sits in the Journey. */
export interface JourneyPosition {
  /** Position of the SegmentProfileReference in the JourneyProfile. */
  readonly segmentIndex: number;
  /** Metres from the start of the SegmentProfile. */
  readonly location: number;
  /** Position of the element among the `SP_Points` children, to break ties. */
  readonly documentOrder: number;
}

export interface ServicePoint extends JourneyPosition {
  readonly kind: 'servicePoint';
  readonly key: string;
  readonly segmentProfileId: string;
  /**
   * The Kilometre reference: the `kmRef` of each reference point at exactly the location in the
   * SegmentProfile, in document order. Empty when there is none. Plays no part in the order.
   */
  readonly kilometreReferences: readonly number[];
  readonly timingPointId: string;
  /** False when the own SegmentProfile has no TAF_TAP_Location with the referenced code. */
  readonly tafTapLocationFound: boolean;
  /** Name and abbreviation come from the TAF_TAP_Location. */
  readonly name?: string;
  readonly abbreviation?: string;
  /** The location code comes from the TimingPoint's TAF_TAP_LocationReference. */
  readonly countryCode?: string;
  readonly primaryLocationCode?: string;
  /** The `TP_StopSkipPass` of the JourneyProfile constraint. */
  readonly stopSkipPass?: string;
  /** The four times of the JourneyProfile constraint, as the file holds them. */
  readonly times: ServicePointTimes;
  readonly stopType?: StopType;
}

export interface Signal extends JourneyPosition {
  readonly kind: 'signal';
  readonly key: string;
  readonly segmentProfileId: string;
  /**
   * The Kilometre reference: the `kmRef` of each reference point at exactly the location in the
   * SegmentProfile, in document order. Empty when there is none. Plays no part in the order.
   */
  readonly kilometreReferences: readonly number[];
  /** The `visualIdentifier` of the Signal, not its physical signal id. */
  readonly signalName?: string;
  readonly functions: readonly string[];
}

export type JourneyPoint = ServicePoint | Signal;
