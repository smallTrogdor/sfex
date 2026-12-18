import type { JourneyFileSet, PhysicalSignalIdUniqueDiagnostic } from '../../model';
import { repeats } from '../../util';

/**
 * Runs the domain rule `physical-signal-id-unique` on the Journey file set. Returns one diagnostic
 * per Signal after the first with the same `signal_ID_Physical` in one SegmentProfile. The same
 * `signal_ID_Physical` in two SegmentProfiles is valid.
 */
export function checkPhysicalSignalIdUnique(
  journeyFileSet: JourneyFileSet,
): PhysicalSignalIdUniqueDiagnostic[] {
  const diagnostics: PhysicalSignalIdUniqueDiagnostic[] = [];
  for (const { key, segmentProfiles } of journeyFileSet) {
    for (const segmentProfile of segmentProfiles) {
      for (const { item, first } of repeats(
        segmentProfile.signals,
        ({ physicalId }) => physicalId,
      )) {
        diagnostics.push({
          key,
          ruleId: 'physical-signal-id-unique',
          severity: 'error',
          message: `signal_ID_Physical '${item.physicalId}' is on more than one Signal of SegmentProfile '${segmentProfile.id}'. The first one is on line ${first.line}.`,
          line: item.line,
          path: item.path,
          hint: `Give the Signal a signal_ID_Physical that no other Signal of SegmentProfile '${segmentProfile.id}' has.`,
        });
      }
    }
  }
  return diagnostics;
}
