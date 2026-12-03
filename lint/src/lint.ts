import { XmlDocument, XmlValidateError, XsdValidator } from 'libxml2-wasm';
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

/** One problem that lint reports about a document. */
export interface Diagnostic {
  /** The key of the document that has the problem. */
  readonly key: string;
  readonly ruleId: 'schema-validation';
  readonly severity: 'error';
  /** The engine's wording, without the line break that the engine puts at the end. */
  readonly message: string;
  /** The line of the element, starting at 1. */
  readonly line: number;
  /** The XPath of the element. For an invalid attribute, it names the owning element. */
  readonly path: string;
}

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

/** Runs schema validation on one document and releases the engine's memory for it. */
function validateSchema({ key, content }: LintDocument): Diagnostic[] {
  const xml = XmlDocument.fromBuffer(content);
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
      message: detail.message.replace(/\r?\n$/, ''),
      line: detail.line,
      // The engine's type allows a problem without a node. Schema validation of a parsed
      // document reports every problem on a node, so the fallback is not expected to occur.
      path: detail.xpath ?? '',
    }));
  } finally {
    xml.dispose();
  }
}

/**
 * Lints a document set against the SFERA v3.00 XSD and returns the diagnostics.
 *
 * The function is asynchronous so that the work can move into a Web Worker later without a
 * change for the caller.
 */
export async function lint(documents: DocumentSet): Promise<Diagnostic[]> {
  return documents.flatMap(validateSchema);
}
