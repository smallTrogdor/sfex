import { diffLines, foldContext } from './line-diff';

const lines = (...texts: string[]) => texts.join('\n') + '\n';

function summary(before: string, after: string): string[] {
  return diffLines(before, after).map(
    ({ kind, text }) => `${{ same: ' ', removed: '-', added: '+' }[kind]}${text}`,
  );
}

describe('diffLines', () => {
  it('marks every line of identical texts as the same, with both line numbers', () => {
    expect(diffLines(lines('a', 'b'), lines('a', 'b'))).toEqual([
      { kind: 'same', text: 'a', beforeLine: 1, afterLine: 1 },
      { kind: 'same', text: 'b', beforeLine: 2, afterLine: 2 },
    ]);
  });

  it('gives no lines for two empty texts', () => {
    expect(diffLines('', '')).toEqual([]);
  });

  it('shows a changed line as the removed line followed by the added line', () => {
    expect(diffLines(lines('a', 'b', 'c'), lines('a', 'B', 'c'))).toEqual([
      { kind: 'same', text: 'a', beforeLine: 1, afterLine: 1 },
      { kind: 'removed', text: 'b', beforeLine: 2 },
      { kind: 'added', text: 'B', afterLine: 2 },
      { kind: 'same', text: 'c', beforeLine: 3, afterLine: 3 },
    ]);
  });

  it('numbers lines on each side separately after an insertion and a deletion', () => {
    const result = diffLines(lines('a', 'b', 'c', 'd'), lines('a', 'x', 'y', 'c'));

    expect(result.find((line) => line.text === 'c')).toMatchObject({ beforeLine: 3, afterLine: 4 });
  });

  it('finds an insertion in the middle and a deletion at the end', () => {
    expect(summary(lines('a', 'c', 'd'), lines('a', 'b', 'c'))).toEqual([' a', '+b', ' c', '-d']);
  });

  it('shows everything as added for an empty before text and removed for an empty after text', () => {
    expect(summary('', lines('a'))).toEqual(['+a']);
    expect(summary(lines('a'), '')).toEqual(['-a']);
  });

  it('puts the removed lines of one change before its added lines', () => {
    expect(summary(lines('a', 'b', 'c'), lines('x', 'y', 'c'))).toEqual([
      '-a',
      '-b',
      '+x',
      '+y',
      ' c',
    ]);
  });

  it('keeps a missing final line break from showing as a change of the last line', () => {
    expect(summary('a\nb', 'a\nb\n')).toEqual([' a', ' b']);
  });

  it('keeps the same lines and finds the fewest changes in a longer text', () => {
    const before = lines(...'abcabba'.split(''));
    const after = lines(...'cbabac'.split(''));

    const result = diffLines(before, after);

    expect(
      result
        .filter((line) => line.kind !== 'added')
        .map((line) => line.text)
        .join(''),
    ).toBe('abcabba');
    expect(
      result
        .filter((line) => line.kind !== 'removed')
        .map((line) => line.text)
        .join(''),
    ).toBe('cbabac');
    expect(result.filter((line) => line.kind !== 'same')).toHaveLength(5);
  });

  it('still reproduces both texts when the texts differ in more lines than the search covers', () => {
    const before = lines(...Array.from({ length: 2500 }, (_, index) => `old ${index}`));
    const after = lines(...Array.from({ length: 2500 }, (_, index) => `new ${index}`));

    const result = diffLines(before, after);

    expect(result.filter((line) => line.kind === 'removed')).toHaveLength(2500);
    expect(result.filter((line) => line.kind === 'added')).toHaveLength(2500);
  });
});

describe('foldContext', () => {
  const numbered = (count: number) =>
    lines(...Array.from({ length: count }, (_, index) => `line ${index + 1}`));

  it('shows no rows when nothing changed', () => {
    expect(foldContext(diffLines(numbered(10), numbered(10)), 3)).toEqual([]);
  });

  it('keeps three lines of context around a change and folds the rest', () => {
    const before = numbered(20);
    const after = before.replace('line 10\n', 'changed\n');

    const rows = foldContext(diffLines(before, after), 3);

    expect(
      rows.map((row) => (row.kind === 'gap' ? `gap ${row.lines.length}` : row.line.text)),
    ).toEqual([
      'gap 6',
      'line 7',
      'line 8',
      'line 9',
      'line 10',
      'changed',
      'line 11',
      'line 12',
      'line 13',
      'gap 7',
    ]);
  });

  it('joins two changes whose context touches, with no gap between them', () => {
    const before = numbered(20);
    const after = before.replace('line 5\n', 'a\n').replace('line 10\n', 'b\n');

    const rows = foldContext(diffLines(before, after), 3);

    expect(rows.filter((row) => row.kind === 'gap')).toHaveLength(2);
  });

  it('keeps a gap key that identifies the gap by the index of its first line', () => {
    const before = numbered(20);
    const after = before.replace('line 10\n', 'changed\n');

    const gaps = foldContext(diffLines(before, after), 3).filter((row) => row.kind === 'gap');

    expect(gaps.map((gap) => gap.key)).toEqual([0, 14]);
  });

  it('keeps context around a focused line of an unchanged text', () => {
    const rows = foldContext(diffLines(numbered(20), numbered(20)), 3, new Set([10]));

    expect(rows.filter((row) => row.kind === 'line')).toHaveLength(7);
  });

  it('keeps context around every focused line', () => {
    const rows = foldContext(diffLines(numbered(40), numbered(40)), 1, new Set([5, 30]));

    expect(rows.filter((row) => row.kind === 'line')).toHaveLength(6);
    expect(rows.filter((row) => row.kind === 'gap')).toHaveLength(3);
  });
});
