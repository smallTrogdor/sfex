/**
 * The engine facade. This is the only module that uses `libxml2-wasm`. It turns the bytes of one
 * document into what the engine found and into the facts for the domain rules. It hides how the
 * engine gets there: compiling the schema, releasing the engine's memory, the parse option for
 * large documents and the line correction past line 65 535 (ADR 0003).
 */
import {
  ParseOption,
  XmlDocument,
  XmlParseError,
  XmlValidateError,
  XsdValidator,
} from 'libxml2-wasm';
import type { DocumentFacts, RootElement, SchemaFinding, WellFormednessFinding } from '../model';
import { elementLines } from './element-lines';
import { elementPath } from './element-path';
import { extractFacts } from './facts';
import xsdText from '../../../SFERA_v4.00.xsd?raw';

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
      /** The facts that the domain rules need, whatever the root element is. */
      readonly facts: DocumentFacts;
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
      path: elementPath(xmlRoot),
    };
    const findings = validateSchema(xml);
    const facts = extractFacts(xml);
    const correctLine = lineCorrection(content, [
      root,
      ...findings,
      ...facts.segmentProfiles.flatMap((segmentProfile) => [
        segmentProfile,
        ...segmentProfile.timingPoints,
        ...segmentProfile.signals,
      ]),
      ...facts.segmentProfileReferences.flatMap((reference) => [
        reference,
        ...reference.timingPointConstraints,
      ]),
      ...facts.trainCharacteristics,
      ...facts.trainCharacteristicsRefs,
    ]);
    const withCorrectLines = <Element extends ElementWithLine>(
      elements: readonly Element[],
    ): Element[] => elements.map((element) => ({ ...element, line: correctLine(element) }));
    return {
      wellFormed: true,
      root: { ...root, line: correctLine(root) },
      findings: findings.map((finding) => ({ ...finding, line: correctLine(finding) })),
      facts: {
        journeyProfiles: facts.journeyProfiles,
        segmentProfiles: withCorrectLines(facts.segmentProfiles).map((segmentProfile) => ({
          ...segmentProfile,
          timingPoints: withCorrectLines(segmentProfile.timingPoints),
          signals: withCorrectLines(segmentProfile.signals),
        })),
        segmentProfileReferences: withCorrectLines(facts.segmentProfileReferences).map(
          (reference) => ({
            ...reference,
            timingPointConstraints: withCorrectLines(reference.timingPointConstraints),
          }),
        ),
        trainCharacteristics: withCorrectLines(facts.trainCharacteristics),
        trainCharacteristicsRefs: withCorrectLines(facts.trainCharacteristicsRefs),
      },
    };
  } finally {
    xml.dispose();
  }
}
