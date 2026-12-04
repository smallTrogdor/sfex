import type { SchemaFinding, SchemaValidationDiagnostic } from '../../model';
import { classifySchemaMessage, hintFor } from './hints';

/**
 * Runs schema validation on what the engine found when it validated one document against the
 * SFERA XSD. Returns one diagnostic per finding, with a hint when lint recognises the message.
 */
export function checkSchemaValidation(
  key: string,
  findings: readonly SchemaFinding[],
): SchemaValidationDiagnostic[] {
  return findings.map(({ message, line, path }) => {
    const problem = classifySchemaMessage(message);
    return {
      key,
      ruleId: 'schema-validation',
      severity: 'error',
      message,
      line,
      path,
      ...(problem === undefined ? {} : { hint: hintFor(problem) }),
    };
  });
}
