import type { JourneyFileSet, JourneyProfilePresentDiagnostic } from '../../model';

/**
 * Runs the domain rule `journey-profile-present` on the Journey file set. Returns one warning about
 * the Journey file set as a whole when no document of the Journey file set has a JourneyProfile,
 * also when the Journey file set is empty.
 */
export function checkJourneyProfilePresent(
  journeyFileSet: JourneyFileSet,
): JourneyProfilePresentDiagnostic[] {
  if (journeyFileSet.some(({ journeyProfiles }) => journeyProfiles > 0)) {
    return [];
  }
  return [
    {
      key: null,
      ruleId: 'journey-profile-present',
      severity: 'warning',
      message: 'The Journey has no JourneyProfile.',
      hint: 'Add a JourneyProfile that references the SegmentProfiles of the Journey.',
    },
  ];
}
