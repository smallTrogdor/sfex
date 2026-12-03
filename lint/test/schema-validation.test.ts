import { expect, test } from 'vitest';
import { lint } from '../src/index';
import { fixture } from './fixtures';

test('a valid bare profile gives no diagnostics', async () => {
  const content = await fixture('segment-profile-valid.xml');

  const diagnostics = await lint([{ key: 'valid.xml', content }]);

  expect(diagnostics).toEqual([]);
});

test('a bare profile with a schema violation gives a diagnostic that says where it is', async () => {
  const content = await fixture('segment-profile-missing-attribute.xml');

  const diagnostics = await lint([{ key: 'broken.xml', content }]);

  expect(diagnostics).toEqual([
    {
      key: 'broken.xml',
      ruleId: 'schema-validation',
      severity: 'error',
      message: "Element 'TimingPoint': The attribute 'location' is required but missing.",
      line: 8,
      path: '/SegmentProfile/SP_Points/TimingPoint[2]',
    },
  ]);
});
