import { lint, type Diagnostic } from 'sfex-lint';
import type { JourneyFileRoot, JourneyFileSetProblem, ReviewProblem } from '../domain';

/** One JourneyFile as Review lists it. */
export interface ReviewFile {
  /**
   * Identifies the file in Review. It is the file name, which is unique in the Journey file set.
   */
  readonly key: string;
  readonly fileName: string;
  readonly root: JourneyFileRoot;
  /** Whether the file differs from what the user uploaded, after the same serialization. */
  readonly changed: boolean;
}

/** What lint reports, by file key, with an entry for every file. */
export type ProblemsByKey = ReadonlyMap<string, readonly ReviewProblem[]>;

/** What one lint run reports on the Journey file set. */
export interface LintResult {
  readonly byFile: ProblemsByKey;
  /** The problems about the Journey file set as a whole, which belong to no file. */
  readonly journeyFileSetWide: readonly JourneyFileSetProblem[];
}

/** What lint reports on the Journey file set as it is now. */
export interface JourneyFileSetLint {
  /**
   * `checking` while the Journey file set has a change that lint has not checked yet, and `failed`
   * when lint itself failed on the latest change.
   */
  readonly status: 'checking' | 'done' | 'failed';
  /**
   * The problems from the latest lint run that finished. Empty before the first upload, and
   * undefined after a failed run.
   */
  readonly problems?: ProblemsByKey;
  /** The problems about the Journey file set as a whole from the latest lint run that finished. */
  readonly journeyFileSetProblems: readonly JourneyFileSetProblem[];
}

/** The text of a file as exported, and what lint should check. */
export interface ReviewText {
  readonly key: string;
  readonly text: string;
}

/**
 * Lints the texts and groups what lint reports by file key, in line order. Lint reads bytes, and
 * the files are UTF-8, so the texts are encoded as UTF-8. Files without a problem get an empty
 * list. A diagnostic about the Journey file set as a whole has no file key and goes to
 * `journeyFileSetWide`.
 */
export async function lintTexts(texts: readonly ReviewText[]): Promise<LintResult> {
  const encoder = new TextEncoder();
  const diagnostics = await lint(
    texts.map(({ key, text }) => ({ key, content: encoder.encode(text) })),
  );
  const problems = new Map<string, ReviewProblem[]>(texts.map(({ key }) => [key, []]));
  const journeyFileSetWide: JourneyFileSetProblem[] = [];
  for (const diagnostic of diagnostics) {
    if (diagnostic.key === null) {
      const { ruleId, severity, message, hint } = diagnostic;
      journeyFileSetWide.push({ ruleId, severity, message, hint });
    } else {
      problems.get(diagnostic.key)?.push(toProblem(diagnostic));
    }
  }
  for (const list of problems.values()) {
    list.sort((a, b) => a.line - b.line);
  }
  return { byFile: problems, journeyFileSetWide };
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
