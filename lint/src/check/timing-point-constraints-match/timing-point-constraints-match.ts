import type {
  JourneyFileSet,
  ResolvedSegmentProfileReferences,
  TimingPointConstraintsMatchDiagnostic,
} from '../../model';
import { repeats } from '../../util';

/**
 * Runs the domain rule `timing-point-constraints-match` on the Journey file set. Returns one
 * diagnostic per TimingPointConstraints whose `TP_ID` no TimingPoint of the referenced
 * SegmentProfile has, and one per TimingPointConstraints after the first with the same `TP_ID` in
 * one SegmentProfileReference. Skips a reference that `segment-profile-reference-match` did not
 * resolve, because that rule reports it (ADR 0005).
 */
export function checkTimingPointConstraintsMatch(
  journeyFileSet: JourneyFileSet,
  resolved: ResolvedSegmentProfileReferences,
): TimingPointConstraintsMatchDiagnostic[] {
  const diagnostics: TimingPointConstraintsMatchDiagnostic[] = [];
  for (const { key, segmentProfileReferences } of journeyFileSet) {
    for (const reference of segmentProfileReferences) {
      const segmentProfile = resolved.get(reference);
      if (segmentProfile === undefined) {
        continue;
      }
      const timingPointIds = new Set(segmentProfile.timingPoints.map(({ id }) => id));
      const firsts = new Map(
        repeats(reference.timingPointConstraints, ({ timingPointId }) => timingPointId).map(
          ({ item, first }) => [item, first],
        ),
      );
      for (const constraints of reference.timingPointConstraints) {
        const { timingPointId, line, path } = constraints;
        const fields = {
          key,
          ruleId: 'timing-point-constraints-match',
          severity: 'error',
          line,
          path,
        } as const;
        if (!timingPointIds.has(timingPointId)) {
          diagnostics.push({
            ...fields,
            message: `The TimingPointConstraints refers to TP_ID '${timingPointId}', which no TimingPoint of SegmentProfile '${segmentProfile.id}' has.`,
            hint: `Correct the TP_ID of the TP_ID_Reference, or add a TimingPoint with TP_ID '${timingPointId}' to SegmentProfile '${segmentProfile.id}'.`,
          });
        }
        const first = firsts.get(constraints);
        if (first !== undefined) {
          diagnostics.push({
            ...fields,
            message: `The SegmentProfileReference to '${reference.id}' constrains TP_ID '${timingPointId}' more than once. The first TimingPointConstraints is on line ${first.line}.`,
            hint: 'Remove this TimingPointConstraints, or model the second pass of the train in its own SegmentProfile with its own SegmentProfileReference.',
          });
        }
      }
    }
  }
  return diagnostics;
}
