import {
  ParseOption,
  XmlDocument,
  XmlParseError,
  XmlValidateError,
  XsdValidator,
} from 'libxml2-wasm';
import { elementLines } from './element-lines';
import xsdText from '../../SFERA_v3.00.xsd?raw';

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
  /** The engine's wording, without the line break that the engine puts at the end. */
  readonly message: string;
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

/** One problem that lint reports about a document. The rule id tells the two kinds apart. */
export type Diagnostic = WellFormednessDiagnostic | SchemaValidationDiagnostic;

let validator: XsdValidator | undefined;

/** Compiles the bundled SFERA XSD on the first call and returns the same validator afterwards. */
function schemaValidator(): XsdValidator {
  if (validator === undefined) {
    const xsd = XmlDocument.fromString(xsdText);
    try {
      validator = XsdValidator.fromDoc(xsd);
    } finally {
      xsd.dispose();
    }
  }
  return validator;
}

/** Removes the line break that the engine puts at the end of a message. */
function withoutTrailingLineBreak(message: string): string {
  return message.replace(/\r?\n$/, '');
}

/** Runs schema validation on one parsed document. */
function validateSchema(key: string, xml: XmlDocument): SchemaValidationDiagnostic[] {
  try {
    schemaValidator().validate(xml);
    return [];
  } catch (error) {
    if (!(error instanceof XmlValidateError)) {
      throw error;
    }
    return error.details.map((detail) => ({
      key,
      ruleId: 'schema-validation',
      severity: 'error',
      message: withoutTrailingLineBreak(detail.message),
      line: detail.line,
      // The engine's type allows a problem without a node. Schema validation of a parsed
      // document reports every problem on a node, so the fallback is not expected to occur.
      path: detail.xpath ?? '',
    }));
  }
}

/** The largest line that the engine stores for an element. */
const LAST_LINE_FROM_ENGINE = 65_535;

/**
 * Replaces the line of each diagnostic past the last line that the engine stores for an element.
 * A diagnostic keeps the engine's line, which is close to the element, when the second read of
 * the bytes does not find the element.
 */
function withLinesOfLargeDocument(
  content: Uint8Array,
  diagnostics: SchemaValidationDiagnostic[],
): SchemaValidationDiagnostic[] {
  const isPastLastLine = ({ line }: SchemaValidationDiagnostic): boolean =>
    line >= LAST_LINE_FROM_ENGINE;
  if (!diagnostics.some(isPastLastLine)) {
    return diagnostics;
  }
  const lines = elementLines(
    content,
    diagnostics.filter(isPastLastLine).map(({ path }) => path),
  );
  return diagnostics.map((diagnostic) =>
    isPastLastLine(diagnostic)
      ? { ...diagnostic, line: lines.get(diagnostic.path) ?? diagnostic.line }
      : diagnostic,
  );
}

/**
 * Runs the well-formedness check on one document, then schema validation if the document is
 * well-formed. Releases the engine's memory for the document.
 */
function lintDocument({ key, content }: LintDocument): Diagnostic[] {
  let xml: XmlDocument;
  try {
    // Without this option the engine reports 65 535 for every later line. With it the engine
    // reports a line near the element, which `withLinesOfLargeDocument` then replaces.
    xml = XmlDocument.fromBuffer(content, { option: ParseOption.XML_PARSE_BIG_LINES });
  } catch (error) {
    if (!(error instanceof XmlParseError)) {
      throw error;
    }
    return error.details.map((detail) => ({
      key,
      ruleId: 'well-formedness',
      severity: 'error',
      message: withoutTrailingLineBreak(detail.message),
      line: detail.line,
      column: detail.col,
    }));
  }
  try {
    return withLinesOfLargeDocument(content, validateSchema(key, xml));
  } finally {
    xml.dispose();
  }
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
 * Lints a document set and returns the diagnostics. Each document gets the well-formedness check
 * and, if it is well-formed, schema validation against the SFERA v3.00 XSD.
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
