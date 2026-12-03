import { runEngine, type RootElement } from './engine';
import { classifySchemaMessage, hintFor } from './schema-hints';
import { classifyWellFormednessMessage, wellFormednessHintFor } from './well-formedness-hints';

/**
 * One piece of SFERA XML given to lint. The glossary calls it a document. The type has a prefix
 * because `Document` is the name of a DOM type in the browser code that calls lint.
 */
export interface LintDocument {
  /** Identifies the document in the diagnostics. The caller chooses it. */
  readonly key: string;
  /** The XML as bytes, in the encoding that the document declares. */
  readonly content: Uint8Array;
}

/** The documents given to one lint run. The order carries no meaning. */
export type DocumentSet = readonly LintDocument[];

/** What every diagnostic has, whichever check reports it. */
interface DiagnosticBase {
  /** The key of the document that has the problem. */
  readonly key: string;
  readonly severity: 'error';
  /**
   * What is wrong. The well-formedness check and schema validation give the engine's wording,
   * without the line break that the engine puts at the end. The accepted-root check gives SFEX
   * wording.
   */
  readonly message: string;
  /**
   * Advice in SFEX wording on what to change to resolve the diagnostic. The field is absent when
   * lint has no hint for the problem, which is normal. It is never an empty string.
   */
  readonly hint?: string;
}

/** A diagnostic from the well-formedness check. */
export interface WellFormednessDiagnostic extends DiagnosticBase {
  readonly ruleId: 'well-formedness';
  /** The line where the engine found the problem, starting at 1. */
  readonly line: number;
  /** The column in that line, starting at 1. For a wrong end tag, it is the column after the tag. */
  readonly column: number;
}

/** A diagnostic from schema validation. */
export interface SchemaValidationDiagnostic extends DiagnosticBase {
  readonly ruleId: 'schema-validation';
  /** The line where the start tag of the element ends, starting at 1. */
  readonly line: number;
  /** The XPath of the element. For an invalid attribute, it names the owning element. */
  readonly path: string;
}

/** A diagnostic from the accepted-root check. */
export interface AcceptedRootDiagnostic extends DiagnosticBase {
  readonly ruleId: 'accepted-root';
  /** The line where the start tag of the root element ends, starting at 1. */
  readonly line: number;
  /** The same hint for every root that is not accepted. It lists the accepted roots. */
  readonly hint: string;
}

/** One problem that lint reports about a document. The rule id tells the three kinds apart. */
export type Diagnostic =
  WellFormednessDiagnostic | AcceptedRootDiagnostic | SchemaValidationDiagnostic;

/**
 * The root elements that lint treats as a SFERA file, by their names in the SFERA XSD. The lint
 * glossary defines the accepted roots. The XSD has no target namespace, so an accepted root has
 * no namespace.
 */
const ACCEPTED_ROOT_NAMES: ReadonlySet<string> = new Set([
  // The six SFERA message elements.
  'SFERA_B2G_EventMessage',
  'SFERA_B2G_ReplyMessage',
  'SFERA_B2G_RequestMessage',
  'SFERA_G2B_EventMessage',
  'SFERA_G2B_ReplyMessage',
  'SFERA_G2B_RequestMessage',
  // The roots of a bare profile.
  'JourneyProfile',
  'SegmentProfile',
  'TrainCharacteristics',
  // The ground-to-board event payload and Related Train Information.
  'G2B_EventPayload',
  'RelatedTrainInformation',
]);

/**
 * The hint of every accepted-root diagnostic. It lists the accepted roots and does not guess which
 * one the user meant.
 */
const ACCEPTED_ROOT_HINT = `Change the root element to one of ${[...ACCEPTED_ROOT_NAMES]
  .map((name) => `'${name}'`)
  .join(', ')}. An accepted root has no namespace.`;

/**
 * Runs the accepted-root check on the root element of one well-formed document. Returns one
 * diagnostic if the root is not an accepted root, and no diagnostic otherwise.
 */
function checkAcceptedRoot(key: string, root: RootElement): AcceptedRootDiagnostic[] {
  const { name, namespace } = root;
  if (namespace === '' && ACCEPTED_ROOT_NAMES.has(name)) {
    return [];
  }
  const inNamespace = namespace === '' ? '' : ` in the namespace '${namespace}'`;
  return [
    {
      key,
      ruleId: 'accepted-root',
      severity: 'error',
      message: `The root element '${name}'${inNamespace} is not an accepted root.`,
      line: root.line,
      hint: ACCEPTED_ROOT_HINT,
    },
  ];
}

/**
 * Runs the checks on one document in this order: the well-formedness check, the accepted-root
 * check and schema validation. A check gives diagnostics only if the checks before it give none.
 * The engine validates a document whatever its root is, and lint discards those findings when the
 * root is not an accepted root.
 */
function lintDocument({ key, content }: LintDocument): Diagnostic[] {
  const result = runEngine(content);
  if (!result.wellFormed) {
    return result.findings.map(({ message, line, column }) => {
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
  const rootDiagnostics = checkAcceptedRoot(key, result.root);
  if (rootDiagnostics.length > 0) {
    return rootDiagnostics;
  }
  return result.findings.map(({ message, line, path }) => {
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
