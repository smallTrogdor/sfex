import { expect, test } from 'vitest';
import type { WellFormednessFinding } from '../../model';
import { checkWellFormedness } from './well-formedness';

function finding(message: string, line = 4, column = 24): WellFormednessFinding {
  return { check: 'well-formedness', message, line, column };
}

test('a finding with a recognised message gives a diagnostic with a hint', () => {
  expect(checkWellFormedness('a.xml', [finding('Document is empty', 1, 1)])).toEqual([
    {
      key: 'a.xml',
      ruleId: 'well-formedness',
      severity: 'error',
      message: 'Document is empty',
      line: 1,
      column: 1,
      hint: expect.any(String) as unknown as string,
    },
  ]);
});

test('a finding with a message that lint does not recognise gives a diagnostic without a hint field', () => {
  const [diagnostic] = checkWellFormedness('a.xml', [finding('Comment not terminated')]);

  expect(diagnostic).toBeDefined();
  expect(diagnostic).not.toHaveProperty('hint');
});

test('each finding gives one diagnostic in the same order, with its own line and column', () => {
  const diagnostics = checkWellFormedness('a.xml', [
    finding('Comment not terminated', 2, 5),
    finding('Document is empty', 7, 1),
  ]);

  expect(diagnostics.map(({ line, column }) => [line, column])).toEqual([
    [2, 5],
    [7, 1],
  ]);
});

test('no findings give no diagnostics', () => {
  expect(checkWellFormedness('a.xml', [])).toEqual([]);
});
