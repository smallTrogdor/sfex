import { expect, test } from 'vitest';
import type { SchemaFinding } from '../../model';
import { checkSchemaValidation } from './schema-validation';

function finding(message: string, line = 8, path = '/SegmentProfile'): SchemaFinding {
  return { check: 'schema-validation', message, line, path };
}

const missingAttribute = "Element 'TimingPoint': The attribute 'location' is required but missing.";

test('a finding with a recognised message gives a diagnostic with a hint', () => {
  expect(
    checkSchemaValidation('a.xml', [
      finding(missingAttribute, 8, '/SegmentProfile/SP_Points/TimingPoint[2]'),
    ]),
  ).toEqual([
    {
      key: 'a.xml',
      ruleId: 'schema-validation',
      severity: 'error',
      message: missingAttribute,
      line: 8,
      path: '/SegmentProfile/SP_Points/TimingPoint[2]',
      hint: "Add the attribute 'location' to 'TimingPoint'.",
    },
  ]);
});

test('a finding with a message that lint does not recognise gives a diagnostic without a hint field', () => {
  const [diagnostic] = checkSchemaValidation('a.xml', [
    finding("Element 'IM_ID': The element is not 'nillable'."),
  ]);

  expect(diagnostic).toBeDefined();
  expect(diagnostic).not.toHaveProperty('hint');
});

test('two findings with the same message on the same element give two diagnostics', () => {
  const diagnostics = checkSchemaValidation('a.xml', [
    finding(missingAttribute),
    finding(missingAttribute),
  ]);

  expect(diagnostics).toHaveLength(2);
});

test('a finding with an empty path keeps the empty path', () => {
  const [diagnostic] = checkSchemaValidation('a.xml', [finding(missingAttribute, 8, '')]);

  expect(diagnostic?.path).toBe('');
});

test('no findings give no diagnostics', () => {
  expect(checkSchemaValidation('a.xml', [])).toEqual([]);
});
