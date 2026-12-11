import { lint, type Diagnostic } from 'sfex-lint';
import type { ReviewProblem } from '../domain';
import type { JourneyFileRoot } from '../domain';

/** One Journey file as the Review step lists it. */
export interface ReviewFile {
  /** Identifies the file in the Review step. It is the file name, which is unique in the Journey. */
  readonly key: string;
  readonly fileName: string;
  readonly root: JourneyFileRoot;
  /** Whether the file differs from what the user uploaded, after the same serialization. */
  readonly changed: boolean;
}

/** What lint reports, by file key, with an entry for every file. */
export type ProblemsByKey = ReadonlyMap<string, readonly ReviewProblem[]>;

/** What lint reports on the Journey as it is now. */
export interface JourneyLint {
  /**
   * `checking` while the Journey has a change that lint has not checked yet, and `failed` when
   * lint itself failed on the latest change.
   */
  readonly status: 'checking' | 'done' | 'failed';
  /**
   * The problems from the latest lint run that finished. Empty before the first upload, and
   * undefined after a failed run.
   */
  readonly problems?: ProblemsByKey;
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
/** PROTOTYPE: the key under which the problems about the Journey as a whole are kept. */
export const JOURNEY_WIDE_KEY = '';

export async function lintTexts(texts: readonly ReviewText[]): Promise<ProblemsByKey> {
  const encoder = new TextEncoder();
  const diagnostics = await lint(
    texts.map(({ key, text }) => ({ key, content: encoder.encode(text) })),
  );
  const problems = new Map<string, ReviewProblem[]>(texts.map(({ key }) => [key, []]));
  for (const diagnostic of diagnostics) {
    if (diagnostic.key !== null) {
      problems.get(diagnostic.key)?.push(toProblem(diagnostic));
    } else {
      // PROTOTYPE: keep the Journey-wide diagnostics, so the file explorer can show them.
      const journeyWide = problems.get(JOURNEY_WIDE_KEY) ?? [];
      problems.set(JOURNEY_WIDE_KEY, journeyWide);
      journeyWide.push({
        ruleId: diagnostic.ruleId,
        severity: diagnostic.severity,
        message: diagnostic.message,
        hint: diagnostic.hint,
        line: 0,
      });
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
