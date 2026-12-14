/**
 * Why a JourneyPoint was not moved to another SegmentProfile: the target already has the TP_ID,
 * a TAF_TAP_Location or TimingPoint with the location code, or the physical signal id. `value`
 * is that TP_ID, code or id.
 */
export interface MoveRefusal {
  readonly reason: 'timingPointIdInUse' | 'locationCodeInUse' | 'signalIdInUse';
  readonly segmentProfileId: string;
  readonly value: string;
}
