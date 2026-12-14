import type { JourneyPoint } from './journey-points';

/** Why a TP_ID was not changed. */
export type TimingPointIdRefusal =
  | { readonly reason: 'timingPointIdBlank' }
  /** Another TimingPoint or TimingPointConstraints of that SegmentProfile already has the TP_ID. */
  | { readonly reason: 'timingPointIdInUse'; readonly segmentProfileId: string };

/** Trims the TP_ID. Returns undefined when it is blank. */
export function completeTimingPointId(timingPointId: string): string | undefined {
  return timingPointId.trim() || undefined;
}

/**
 * How many Service Points of the Journey have the TP_ID. A switchback station has one per
 * SegmentProfile it is in, so a count above one is not a defect.
 */
export function timingPointIdOccurrences(
  journeyPoints: readonly JourneyPoint[],
  timingPointId: string,
): number {
  return journeyPoints.filter(
    (point) => point.kind === 'servicePoint' && point.timingPointId === timingPointId,
  ).length;
}
