import type { JourneyFileSet, TimingPointIdUniqueDiagnostic } from '../../model';
import { repeats } from '../../util';

/**
 * Runs the domain rule `timing-point-id-unique` on the Journey file set. Returns one diagnostic per
 * TimingPoint after the first with the same `TP_ID` in one SegmentProfile. The same `TP_ID` in two
 * SegmentProfiles is valid, as at a switchback.
 */
export function checkTimingPointIdUnique(
  journeyFileSet: JourneyFileSet,
): TimingPointIdUniqueDiagnostic[] {
  const diagnostics: TimingPointIdUniqueDiagnostic[] = [];
  for (const { key, segmentProfiles } of journeyFileSet) {
    for (const segmentProfile of segmentProfiles) {
      for (const { item, first } of repeats(segmentProfile.timingPoints, ({ id }) => id)) {
        diagnostics.push({
          key,
          ruleId: 'timing-point-id-unique',
          severity: 'error',
          message: `TP_ID '${item.id}' is on more than one TimingPoint of SegmentProfile '${segmentProfile.id}'. The first one is on line ${first.line}.`,
          line: item.line,
          path: item.path,
          hint: `Give the TimingPoint a TP_ID that no other TimingPoint of SegmentProfile '${segmentProfile.id}' has.`,
        });
      }
    }
  }
  return diagnostics;
}
