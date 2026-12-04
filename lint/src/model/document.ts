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
