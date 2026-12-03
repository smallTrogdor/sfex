/**
 * The engine facade. This is the only module that uses `libxml2-wasm`. It turns the bytes of one
 * document into what the engine found, and it hides how the engine gets there: compiling the
 * schema, releasing the engine's memory, the parse option for large documents and the line
 * correction past line 65 535 (ADR 0003).
 */
import {
  ParseOption,
  XmlDocument,
  type XmlElement,
  XmlParseError,
  XmlValidateError,
  XsdValidator,
} from 'libxml2-wasm';
import { elementLines } from './element-lines';
import xsdText from '../../SFERA_v3.00.xsd?raw';

/** A problem that the engine found while it parsed the bytes of a document. */
export interface WellFormednessFinding {
  readonly check: 'well-formedness';
  /** The engine's message, without the line break that the engine puts at the end. */
  readonly message: string;
  /** The line where the engine found the problem, starting at 1. */
  readonly line: number;
  /** The column in that line, starting at 1. For a wrong end tag, it is the column after the tag. */
  readonly column: number;
}

/** A problem that the engine found while it validated a document against the SFERA XSD. */
export interface SchemaFinding {
  readonly check: 'schema-validation';
  /** The engine's message, without the line break that the engine puts at the end. */
  readonly message: string;
  /** The line where the start tag of the element ends, starting at 1. */
  readonly line: number;
  /** The XPath of the element. For an invalid attribute, it names the owning element. */
  readonly path: string;
}

/** The root element of a well-formed document. */
export interface RootElement {
  /** The local name, without a prefix. */
  readonly name: string;
  /** The namespace URI, or the empty string for an element in no namespace. */
  readonly namespace: string;
  /** The line where the start tag of the root ends, starting at 1. */
  readonly line: number;
  /** The path of the root in the form that the engine writes in a schema finding. */
  readonly path: string;
}

/** What the engine found in the bytes of one document. */
export type EngineResult =
  | {
      readonly wellFormed: false;
      readonly findings: readonly WellFormednessFinding[];
    }
  | {
      readonly wellFormed: true;
      readonly root: RootElement;
      /** The findings of schema validation, which runs whatever the root element is. */
      readonly findings: readonly SchemaFinding[];
    };

/** The largest line that the engine stores for an element. */
const LAST_LINE_FROM_ENGINE = 65_535;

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

/** Returns the path of the root element in the form that the engine writes in a schema finding. */
function rootPath(root: XmlElement): string {
  if (root.namespaceUri === '') {
    return `/${root.name}`;
  }
  // The engine names an element by its position when the element has a namespace and no prefix.
  return root.prefix === '' ? '/*' : `/${root.prefix}:${root.name}`;
}

/** Runs schema validation on one parsed document. */
function validateSchema(xml: XmlDocument): SchemaFinding[] {
  try {
    schemaValidator().validate(xml);
    return [];
  } catch (error) {
    if (!(error instanceof XmlValidateError)) {
      throw error;
    }
    return error.details.map((detail) => ({
      check: 'schema-validation',
      message: withoutTrailingLineBreak(detail.message),
      line: detail.line,
      // The engine's type allows a problem without a node. Schema validation of a parsed
      // document reports every problem on a node, so the fallback is not expected to occur.
      path: detail.xpath ?? '',
    }));
  }
}

/** An element in a document, named by its path in the form that the engine writes. */
interface ElementWithLine {
  readonly line: number;
  readonly path: string;
}

/**
 * Returns a function that gives the line of an element. For a line at or past the last line that
 * the engine stores for an element, it gives the line that a second read of the bytes finds
 * (ADR 0003). The function reads the bytes at most once, for all the given elements. An element
 * keeps the engine's line, which is close to the element, when the second read does not find it.
 */
function lineCorrection(
  content: Uint8Array,
  elements: readonly ElementWithLine[],
): (element: ElementWithLine) => number {
  const isPastLastLine = ({ line }: ElementWithLine): boolean => line >= LAST_LINE_FROM_ENGINE;
  if (!elements.some(isPastLastLine)) {
    return ({ line }) => line;
  }
  const lines = elementLines(
    content,
    elements.filter(isPastLastLine).map(({ path }) => path),
  );
  return (element) =>
    isPastLastLine(element) ? (lines.get(element.path) ?? element.line) : element.line;
}

/**
 * Parses the bytes of one document and, if the document is well-formed, validates it against the
 * SFERA XSD. Releases the engine's memory for the document, also when the engine throws.
 *
 * Throws any error from the engine that is neither a parse error nor a validation error.
 */
export function runEngine(content: Uint8Array): EngineResult {
  let xml: XmlDocument;
  try {
    // Without this option the engine reports 65 535 for every later line. With it the engine
    // reports a line near the element, which `lineCorrection` then replaces.
    xml = XmlDocument.fromBuffer(content, { option: ParseOption.XML_PARSE_BIG_LINES });
  } catch (error) {
    if (!(error instanceof XmlParseError)) {
      throw error;
    }
    return {
      wellFormed: false,
      // The parser counts lines in 32 bits, so these lines need no correction.
      findings: error.details.map((detail) => ({
        check: 'well-formedness',
        message: withoutTrailingLineBreak(detail.message),
        line: detail.line,
        column: detail.col,
      })),
    };
  }
  try {
    const xmlRoot = xml.root;
    const root: RootElement = {
      name: xmlRoot.name,
      namespace: xmlRoot.namespaceUri,
      line: xmlRoot.line,
      path: rootPath(xmlRoot),
    };
    const findings = validateSchema(xml);
    const correctLine = lineCorrection(content, [root, ...findings]);
    return {
      wellFormed: true,
      root: { ...root, line: correctLine(root) },
      findings: findings.map((finding) => ({ ...finding, line: correctLine(finding) })),
    };
  } finally {
    xml.dispose();
  }
}
