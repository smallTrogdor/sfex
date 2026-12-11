import type { Journey, TimingPointIdUniqueDiagnostic } from '../../model';
import { repeats } from '../../util';

/**
 * Runs the domain rule `timing-point-id-unique` on the Journey. Returns one diagnostic per
 * TimingPoint after the first with the same `TP_ID` in one SegmentProfile. The same `TP_ID` in two
 * SegmentProfiles is valid, as at a switchback.
 */
export function checkTimingPointIdUnique(journey: Journey): TimingPointIdUniqueDiagnostic[] {
  const diagnostics: TimingPointIdUniqueDiagnostic[] = [];
  for (const { key, segmentProfiles } of journey) {
    for (const profile of segmentProfiles) {
      for (const { item, first } of repeats(profile.timingPoints, ({ id }) => id)) {
        diagnostics.push({
          key,
          ruleId: 'timing-point-id-unique',
          severity: 'error',
          message: `TP_ID '${item.id}' is on more than one TimingPoint of SegmentProfile '${profile.id}'. The first one is on line ${first.line}.`,
          line: item.line,
          path: item.path,
          hint: `Give the TimingPoint a TP_ID that no other TimingPoint of SegmentProfile '${profile.id}' has.`,
        });
      }
    }
  }
  return diagnostics;
}
