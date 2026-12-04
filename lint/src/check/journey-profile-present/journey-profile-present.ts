import type { Journey, JourneyProfilePresentDiagnostic } from '../../model';

/**
 * Runs the domain rule `journey-profile-present` on the Journey. Returns one warning about the
 * Journey as a whole when no document of the Journey has a JourneyProfile, also when the Journey
 * is empty.
 */
export function checkJourneyProfilePresent(journey: Journey): JourneyProfilePresentDiagnostic[] {
  if (journey.some(({ journeyProfiles }) => journeyProfiles > 0)) {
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
