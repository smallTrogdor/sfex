/*
 * What the engine finds in one document, in lint's own types. The engine translates its output into
 * these types, and the checks turn them into diagnostics, so no check depends on the engine.
 */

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
