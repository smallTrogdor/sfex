/** One line of a diff. `same` lines have both line numbers, the others only their own side's. */
export interface DiffLine {
  readonly kind: 'same' | 'removed' | 'added';
  readonly text: string;
  /** The line number in the text before the edits, starting at 1. */
  readonly beforeLine?: number;
  /** The line number in the text after the edits, starting at 1. */
  readonly afterLine?: number;
}

/** A line to show, or a run of unchanged lines that the view folds away. */
export type DiffRow =
  | {
      readonly kind: 'line';
      /** The index of the line in the full diff. */
      readonly index: number;
      readonly line: DiffLine;
    }
  | {
      readonly kind: 'gap';
      /** The index of the first hidden line in the full diff. It identifies the gap. */
      readonly key: number;
      readonly lines: readonly DiffLine[];
    };

/**
 * The most lines that differ before the diff gives up looking for the shortest edit script. Past
 * it, the differing middle shows as removed lines followed by added lines.
 */
const MAX_EDITS = 2000;

type Edit = Pick<DiffLine, 'kind' | 'text'>;

/** Every line of both texts, marked as same, removed or added. Removed lines precede added ones. */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = splitLines(before);
  const b = splitLines(after);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) {
    start++;
  }
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const edits: Edit[] = [
    ...a.slice(0, start).map((text): Edit => ({ kind: 'same', text })),
    ...removedBeforeAdded(editScript(a.slice(start, endA), b.slice(start, endB))),
    ...a.slice(endA).map((text): Edit => ({ kind: 'same', text })),
  ];
  let beforeLine = 0;
  let afterLine = 0;
  return edits.map(({ kind, text }): DiffLine => {
    if (kind !== 'added') {
      beforeLine++;
    }
    if (kind !== 'removed') {
      afterLine++;
    }
    return {
      kind,
      text,
      ...(kind === 'added' ? {} : { beforeLine }),
      ...(kind === 'removed' ? {} : { afterLine }),
    };
  });
}

/**
 * Folds the unchanged lines that are further than `context` lines from a changed line or from a
 * focus line (a line number after the edits). Returns no rows when nothing is changed or in focus.
 */
export function foldContext(
  lines: readonly DiffLine[],
  context: number,
  focusLines: ReadonlySet<number> = new Set(),
): DiffRow[] {
  const keep = new Array<boolean>(lines.length).fill(false);
  lines.forEach((line, index) => {
    if (line.kind !== 'same' || (line.afterLine !== undefined && focusLines.has(line.afterLine))) {
      const last = Math.min(lines.length - 1, index + context);
      for (let near = Math.max(0, index - context); near <= last; near++) {
        keep[near] = true;
      }
    }
  });
  if (!keep.includes(true)) {
    return [];
  }
  const rows: DiffRow[] = [];
  for (let index = 0; index < lines.length;) {
    if (keep[index]) {
      rows.push({ kind: 'line', index, line: lines[index] });
      index++;
      continue;
    }
    let end = index;
    while (end < lines.length && !keep[end]) {
      end++;
    }
    rows.push({ kind: 'gap', key: index, lines: lines.slice(index, end) });
    index = end;
  }
  return rows;
}

/** The lines of a text. A final line break ends the last line and does not start another. */
function splitLines(text: string): string[] {
  if (text === '') {
    return [];
  }
  const lines = text.split('\n');
  if (lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines;
}

/** Puts the removed lines of each run of changes before its added lines. */
function removedBeforeAdded(edits: readonly Edit[]): Edit[] {
  const result: Edit[] = [];
  for (let index = 0; index < edits.length;) {
    if (edits[index].kind === 'same') {
      result.push(edits[index++]);
      continue;
    }
    let end = index;
    while (end < edits.length && edits[end].kind !== 'same') {
      end++;
    }
    const run = edits.slice(index, end);
    result.push(...run.filter((edit) => edit.kind === 'removed'));
    result.push(...run.filter((edit) => edit.kind === 'added'));
    index = end;
  }
  return result;
}

/** The shortest edit script from `a` to `b`, by Myers' O(ND) algorithm. */
function editScript(a: readonly string[], b: readonly string[]): Edit[] {
  if (a.length === 0 || b.length === 0) {
    return [
      ...a.map((text): Edit => ({ kind: 'removed', text })),
      ...b.map((text): Edit => ({ kind: 'added', text })),
    ];
  }
  const trace = findTrace(a, b);
  if (!trace) {
    return [
      ...a.map((text): Edit => ({ kind: 'removed', text })),
      ...b.map((text): Edit => ({ kind: 'added', text })),
    ];
  }
  const edits: Edit[] = [];
  let x = a.length;
  let y = b.length;
  for (let d = trace.length - 1; d >= 0; d--) {
    const furthest = trace[d];
    const k = x - y;
    const at = (diagonal: number) => furthest[diagonal + d + 1];
    const previousK = k === -d || (k !== d && at(k - 1) < at(k + 1)) ? k + 1 : k - 1;
    const previousX = at(previousK);
    const previousY = previousX - previousK;
    while (x > previousX && y > previousY) {
      edits.push({ kind: 'same', text: a[x - 1] });
      x--;
      y--;
    }
    if (d > 0) {
      if (x === previousX) {
        edits.push({ kind: 'added', text: b[previousY] });
      } else {
        edits.push({ kind: 'removed', text: a[previousX] });
      }
    }
    x = previousX;
    y = previousY;
  }
  return edits.reverse();
}

/**
 * Runs the forward pass of Myers' algorithm. Entry `d` of the result holds the furthest x of each
 * diagonal `-d - 1` to `d + 1` before round `d`. Returns nothing when the texts differ in more
 * than `MAX_EDITS` lines.
 */
function findTrace(a: readonly string[], b: readonly string[]): Int32Array[] | undefined {
  const limit = Math.min(a.length + b.length, MAX_EDITS);
  const offset = limit + 1;
  const furthest = new Int32Array(2 * limit + 3);
  const trace: Int32Array[] = [];
  for (let d = 0; d <= limit; d++) {
    trace.push(furthest.slice(offset - d - 1, offset + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x =
        k === -d || (k !== d && furthest[offset + k - 1] < furthest[offset + k + 1])
          ? furthest[offset + k + 1]
          : furthest[offset + k - 1] + 1;
      let y = x - k;
      while (x < a.length && y < b.length && a[x] === b[y]) {
        x++;
        y++;
      }
      furthest[offset + k] = x;
      if (x >= a.length && y >= b.length) {
        return trace;
      }
    }
  }
  return undefined;
}
