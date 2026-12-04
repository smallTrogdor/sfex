/** What every diagnostic has, whichever check reports it. */
interface DiagnosticBase {
  /** The key of the document that has the problem. */
  readonly key: string;
  readonly severity: 'error';
  /**
   * What is wrong. The well-formedness check and schema validation give the engine's wording,
   * without the line break that the engine puts at the end. The accepted-root check and the
   * domain rules give SFEX wording.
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

/** A diagnostic from the domain rule `segment-profile-reference-match`. */
export interface SegmentProfileReferenceMatchDiagnostic extends DiagnosticBase {
  readonly ruleId: 'segment-profile-reference-match';
  /** The line where the start tag of the SegmentProfileReference ends, starting at 1. */
  readonly line: number;
  /** The XPath of the SegmentProfileReference. */
  readonly path: string;
  readonly hint: string;
}

/** A diagnostic from the domain rule `profile-version-integer`. */
export interface ProfileVersionIntegerDiagnostic extends DiagnosticBase {
  readonly ruleId: 'profile-version-integer';
  /** The line where the start tag of the element with the version ends, starting at 1. */
  readonly line: number;
  /** The XPath of the element that has the version attribute. */
  readonly path: string;
  readonly hint: string;
}

/** One problem that lint reports about a document. The rule id tells the kinds apart. */
export type Diagnostic =
  | WellFormednessDiagnostic
  | AcceptedRootDiagnostic
  | SchemaValidationDiagnostic
  | SegmentProfileReferenceMatchDiagnostic
  | ProfileVersionIntegerDiagnostic;
