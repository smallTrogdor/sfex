import { expect, test } from 'vitest';
import { lint } from '../src/index';
import { errors } from './errors';
import { fixture } from './fixtures';

test('a valid BareSourceFile gives no diagnostics', async () => {
  const content = await fixture('segment-profile-valid.xml');

  const diagnostics = errors(await lint([{ key: 'valid.xml', content }]));

  expect(diagnostics).toEqual([]);
});

test('a BareSourceFile with a schema violation gives a diagnostic that says where it is and what to change', async () => {
  const content = await fixture('segment-profile-missing-attribute.xml');

  const diagnostics = errors(await lint([{ key: 'broken.xml', content }]));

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

  const diagnostics = errors(await lint([{ key: 'nil.xml', content }]));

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

test('two diagnostics on one value each carry their own hint, in the order of the engine', async () => {
  const content = await fixture('segment-profile-two-diagnostics-on-one-value.xml');

  const diagnostics = errors(await lint([{ key: 'im-id.xml', content }]));

  expect(diagnostics).toStrictEqual([
    {
      key: 'im-id.xml',
      ruleId: 'schema-validation',
      severity: 'error',
      message:
        "Element 'IM_ID': [facet 'maxLength'] The value has a length of '5'; this exceeds the allowed maximum length of '4'.",
      line: 4,
      path: '/SegmentProfile/SP_Zone/IM_ID',
      hint: "Shorten the value of 'IM_ID' to at most 4 characters.",
    },
    {
      key: 'im-id.xml',
      ruleId: 'schema-validation',
      severity: 'error',
      message:
        "Element 'IM_ID': [facet 'pattern'] The value 'ZZ999' is not accepted by the pattern '[0-9A-Z]{4}'.",
      line: 4,
      path: '/SegmentProfile/SP_Zone/IM_ID',
      hint: "Change the value of 'IM_ID' to match the pattern '[0-9A-Z]{4}'.",
    },
  ]);
});
