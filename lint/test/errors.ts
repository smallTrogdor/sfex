import type { Diagnostic } from '../src/index';

/**
 * Keeps the diagnostics with severity `error`. A Journey file set without a JourneyProfile also
 * gets warnings from the domain rules, and the tests that use this helper are about one document.
 */
export function errors(diagnostics: Diagnostic[]): Exclude<Diagnostic, { severity: 'warning' }>[] {
  return diagnostics.filter(
    (diagnostic): diagnostic is Exclude<Diagnostic, { severity: 'warning' }> =>
      diagnostic.severity === 'error',
  );
}
