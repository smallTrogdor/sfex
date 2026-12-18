/**
 * One problem that lint reports about the Journey file set as a whole, such as a missing
 * JourneyProfile.
 */
export interface JourneyFileSetProblem {
  /** The rule that found it, for example `journey-profile-present`. */
  readonly ruleId: string;
  readonly severity: 'error' | 'warning';
  readonly message: string;
  /** Advice on what to change. Absent when lint has none. */
  readonly hint?: string;
}
