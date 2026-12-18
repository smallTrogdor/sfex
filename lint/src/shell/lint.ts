import { checkAcceptedRoot } from '../check/accepted-root';
import { checkJourneyProfilePresent } from '../check/journey-profile-present';
import { checkPhysicalSignalIdUnique } from '../check/physical-signal-id-unique';
import { checkVersionInteger } from '../check/version-integer';
import { checkSchemaValidation } from '../check/schema-validation';
import { checkSegmentProfileReferenceMatch } from '../check/segment-profile-reference-match';
import { checkSegmentProfileReferenced } from '../check/segment-profile-referenced';
import { checkTimingPointConstraintsMatch } from '../check/timing-point-constraints-match';
import { checkTimingPointIdUnique } from '../check/timing-point-id-unique';
import { checkWellFormedness } from '../check/well-formedness';
import { runEngine } from '../engine';
import type {
  Diagnostic,
  DocumentSet,
  JourneyFileSet,
  KeyedDocumentFacts,
  LintDocument,
} from '../model';

/**
 * The diagnostics of the per-document checks, and the facts if the document joins the Journey file
 * set.
 */
interface DocumentResult {
  readonly diagnostics: Diagnostic[];
  readonly facts?: KeyedDocumentFacts;
}

/**
 * Runs the checks on one document in this order: the well-formedness check, the accepted-root check
 * and schema validation. A check gives diagnostics only if the checks before it give none. The
 * engine validates a document whatever its root is, and lint discards those findings when the root
 * is not an AcceptedRoot. A document with an AcceptedRoot joins the Journey file set, also when
 * schema validation reports problems in it (ADR 0005).
 */
function lintDocument({ key, content }: LintDocument): DocumentResult {
  const result = runEngine(content);
  if (!result.wellFormed) {
    return { diagnostics: checkWellFormedness(key, result.findings) };
  }
  const rootDiagnostics = checkAcceptedRoot(key, result.root);
  if (rootDiagnostics.length > 0) {
    return { diagnostics: rootDiagnostics };
  }
  return {
    diagnostics: checkSchemaValidation(key, result.findings),
    facts: { key, ...result.facts },
  };
}

/**
 * Runs the domain rules on the Journey file set. The rules have no order among them (ADR 0005). A
 * rule declares that it depends on another rule by taking that rule's result as a parameter, so it
 * runs after that rule. `timing-point-constraints-match` takes the `resolved` result of
 * `segment-profile-reference-match`.
 */
function runDomainRules(journeyFileSet: JourneyFileSet): Diagnostic[] {
  const referenceMatch = checkSegmentProfileReferenceMatch(journeyFileSet);
  return [
    ...referenceMatch.diagnostics,
    ...checkVersionInteger(journeyFileSet),
    ...checkSegmentProfileReferenced(journeyFileSet),
    ...checkTimingPointConstraintsMatch(journeyFileSet, referenceMatch.resolved),
    ...checkTimingPointIdUnique(journeyFileSet),
    ...checkPhysicalSignalIdUnique(journeyFileSet),
    ...checkJourneyProfilePresent(journeyFileSet),
  ];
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
 * against the SFERA v4.00 XSD if its root is an AcceptedRoot. Then the domain rules run on the
 * Journey file set, which holds the facts of every document with an AcceptedRoot. The diagnostics
 * of the domain rules follow those of the per-document checks. An empty document set gives an empty
 * Journey file set, which gets the warning that it has no JourneyProfile.
 *
 * The returned promise rejects if more than one document has the same key. The engine reports a
 * document that is not XML or that breaks the schema as a parse error or a validation error, and
 * lint turns both into diagnostics. Any other error from the engine is a fault in the engine, and
 * lint lets it reject the promise.
 *
 * The function is asynchronous so that the work can move into a Web Worker later without a change
 * for the caller.
 */
export async function lint(documents: DocumentSet): Promise<Diagnostic[]> {
  assertUniqueKeys(documents);
  const results = documents.map(lintDocument);
  const journeyFileSet = results.flatMap(({ facts }) => (facts === undefined ? [] : [facts]));
  return [...results.flatMap(({ diagnostics }) => diagnostics), ...runDomainRules(journeyFileSet)];
}
