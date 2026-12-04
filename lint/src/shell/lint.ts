import { checkAcceptedRoot } from '../check/accepted-root';
import { checkSchemaValidation } from '../check/schema-validation';
import { checkWellFormedness } from '../check/well-formedness';
import { runEngine } from '../engine';
import type { Diagnostic, DocumentSet, LintDocument } from '../model';

/**
 * Runs the checks on one document in this order: the well-formedness check, the accepted-root
 * check and schema validation. A check gives diagnostics only if the checks before it give none.
 * The engine validates a document whatever its root is, and lint discards those findings when the
 * root is not an accepted root.
 */
function lintDocument({ key, content }: LintDocument): Diagnostic[] {
  const result = runEngine(content);
  if (!result.wellFormed) {
    return checkWellFormedness(key, result.findings);
  }
  const rootDiagnostics = checkAcceptedRoot(key, result.root);
  if (rootDiagnostics.length > 0) {
    return rootDiagnostics;
  }
  return checkSchemaValidation(key, result.findings);
}

/** Throws if more than one document in the set has the same key, because a key names one document. */
function assertUniqueKeys(documents: DocumentSet): void {
  const keys = new Set<string>();
  for (const { key } of documents) {
    if (keys.has(key)) {
      throw new Error(`More than one document in the document set has the key '${key}'.`);
    }
    keys.add(key);
  }
}

/**
 * Lints a document set and returns the diagnostics. Each document gets the well-formedness check,
 * then the accepted-root check if it is well-formed, then the diagnostics of schema validation
 * against the SFERA v3.00 XSD if its root is an accepted root.
 *
 * The returned promise rejects if more than one document has the same key. The engine reports a
 * document that is not XML or that breaks the schema as a parse error or a validation error, and
 * lint turns both into diagnostics. Any other error from the engine is a fault in the engine, and
 * lint lets it reject the promise.
 *
 * The function is asynchronous so that the work can move into a Web Worker later without a
 * change for the caller.
 */
export async function lint(documents: DocumentSet): Promise<Diagnostic[]> {
  assertUniqueKeys(documents);
  return documents.flatMap(lintDocument);
}
