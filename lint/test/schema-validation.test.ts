import { expect, test } from 'vitest';
import { lint } from '../src/index';
import { fixture } from './fixtures';

test('a valid bare profile gives no diagnostics', async () => {
  const content = await fixture('segment-profile-valid.xml');

  const diagnostics = await lint([{ key: 'valid.xml', content }]);

  expect(diagnostics).toEqual([]);
});

test('a bare profile with a schema violation gives a diagnostic that says where it is and what to change', async () => {
  const content = await fixture('segment-profile-missing-attribute.xml');

  const diagnostics = await lint([{ key: 'broken.xml', content }]);

  expect(diagnostics).toStrictEqual([
    {
      key: 'broken.xml',
      ruleId: 'schema-validation',
      severity: 'error',
      message: "Element 'TimingPoint': The attribute 'location' is required but missing.",
      line: 8,
      path: '/SegmentProfile/SP_Points/TimingPoint[2]',
      hint: "Add the attribute 'location' to 'TimingPoint'.",
    },
  ]);
});

test('a schema diagnostic whose message matches no kind of problem has no hint field', async () => {
  const content = await fixture('segment-profile-not-nillable.xml');

  const diagnostics = await lint([{ key: 'nil.xml', content }]);

  expect(diagnostics).toStrictEqual([
    {
      key: 'nil.xml',
      ruleId: 'schema-validation',
      severity: 'error',
      message: "Element 'IM_ID': The element is not 'nillable'.",
      line: 5,
      path: '/SegmentProfile/SP_Zone/IM_ID',
    },
  ]);
});
