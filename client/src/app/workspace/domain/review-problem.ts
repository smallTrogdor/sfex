/** One problem that lint found in a file, as the Review step shows it. */
export interface ReviewProblem {
  /** The check that found it, for example `schema-validation`. */
  readonly ruleId: string;
  readonly severity: 'error' | 'warning';
  readonly message: string;
  /** Advice on what to change. Absent when lint has none. */
  readonly hint?: string;
  /** The line in the file as exported, starting at 1. */
  readonly line: number;
  readonly column?: number;
  /** The XPath of the element, for a schema problem. */
  readonly path?: string;
}
