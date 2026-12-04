import { lint, type Diagnostic } from 'sfex-lint';
import type { ReviewProblem } from '../domain';
import type { ProfileRoot } from './sfera-file';

/** One file of the export as the Review step lists it. */
export interface ReviewFile {
  /** Identifies the file in the Review step. File names can repeat, so it is not the name. */
  readonly key: string;
  readonly fileName: string;
  readonly root: ProfileRoot;
  /** Whether the user inserted the file in the editor, so that no uploaded text precedes it. */
  readonly inserted: boolean;
  /** Whether the file differs from what the user uploaded, after the same serialization. */
  readonly changed: boolean;
}

/** The text of a file as exported, and what lint should check. */
export interface ReviewText {
  readonly key: string;
  readonly text: string;
}

/**
 * Lints the texts and groups what lint reports by file key, in line order. Lint reads bytes, and
 * the files are UTF-8, so the texts are encoded as UTF-8. Files without a problem get an empty list.
 * A diagnostic about the Journey as a whole has no file key, and the Review step does not show it
 * yet.
 */
export async function lintTexts(
  texts: readonly ReviewText[],
): Promise<ReadonlyMap<string, readonly ReviewProblem[]>> {
  const encoder = new TextEncoder();
  const diagnostics = await lint(
    texts.map(({ key, text }) => ({ key, content: encoder.encode(text) })),
  );
  const problems = new Map<string, ReviewProblem[]>(texts.map(({ key }) => [key, []]));
  for (const diagnostic of diagnostics) {
    if (diagnostic.key !== null) {
      problems.get(diagnostic.key)?.push(toProblem(diagnostic));
    }
  }
  for (const list of problems.values()) {
    list.sort((a, b) => a.line - b.line);
  }
  return problems;
}

function toProblem(diagnostic: Exclude<Diagnostic, { key: null }>): ReviewProblem {
  return {
    ruleId: diagnostic.ruleId,
    severity: diagnostic.severity,
    message: diagnostic.message,
    hint: diagnostic.hint,
    line: diagnostic.line,
    column: 'column' in diagnostic ? diagnostic.column : undefined,
    path: 'path' in diagnostic ? diagnostic.path : undefined,
  };
}
