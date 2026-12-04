import type { WellFormednessDiagnostic, WellFormednessFinding } from '../../model';
import { classifyWellFormednessMessage, wellFormednessHintFor } from './hints';

/**
 * Runs the well-formedness check on what the engine found when it parsed one document. Returns one
 * diagnostic per finding, with a hint when lint recognises the message.
 */
export function checkWellFormedness(
  key: string,
  findings: readonly WellFormednessFinding[],
): WellFormednessDiagnostic[] {
  return findings.map(({ message, line, column }) => {
    const problem = classifyWellFormednessMessage(message);
    return {
      key,
      ruleId: 'well-formedness',
      severity: 'error',
      message,
      line,
      column,
      ...(problem === undefined ? {} : { hint: wellFormednessHintFor(problem) }),
    };
  });
}
