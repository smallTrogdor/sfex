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
  readonly timingPointId: string;
  /** False when no SegmentProfile of the Journey defines the referenced TAF_TAP_Location. */
  readonly tafTapLocationFound: boolean;
  /** Name and abbreviation come from the TAF_TAP_Location. */
  readonly name?: string;
  readonly abbreviation?: string;
  /** The location code comes from the TimingPoint's TAF_TAP_LocationReference. */
  readonly countryCode?: string;
  readonly primaryLocationCode?: string;
  /** The `TP_StopSkipPass` of the JourneyProfile constraint. */
  readonly stopSkipPass?: string;
}

export interface Signal extends JourneyPosition {
  readonly kind: 'signal';
  readonly key: string;
  readonly segmentProfileId: string;
  /** The `visualIdentifier` of the Signal, not its physical signal id. */
  readonly signalName?: string;
  readonly functions: readonly string[];
}

export type JourneyPoint = ServicePoint | Signal;

/** One SegmentProfileReference of the JourneyProfile, with what its SegmentProfile says about itself. */
export type JourneySegmentProfileReference =
  | {
      readonly segmentIndex: number;
      readonly segmentProfileId: string;
      readonly resolved: true;
      /** Inserted in this session, so the user can remove it. */
      readonly inserted: boolean;
      readonly name?: string;
      /** `SP_Length` in metres. Missing when the file has no valid one. */
      readonly length?: number;
    }
  | {
      readonly segmentIndex: number;
      readonly segmentProfileId: string;
      /** The JourneyProfile references a SegmentProfile that no uploaded file defines (an Unresolved SegmentProfileReference). */
      readonly resolved: false;
    };
