import { expect, test } from 'vitest';
import { lint } from '../src/index';
import { errors } from './errors';
import { fixture } from './fixtures';

test('a document that is not well-formed gives a diagnostic with a line, a column and a hint', async () => {
  const content = await fixture('segment-profile-mismatched-tag.xml');

  const diagnostics = errors(await lint([{ key: 'broken.xml', content }]));

  expect(diagnostics).toEqual([
    {
      key: 'broken.xml',
      ruleId: 'well-formedness',
      severity: 'error',
      message: 'Opening and ending tag mismatch: IM_ID line 4 and IM_Id',
      line: 4,
      column: 24,
      hint: "Change the end tag 'IM_Id' to 'IM_ID', or close 'IM_ID', opened in line 4, before it.",
    },
  ]);
});

test('a document that is not well-formed gives no schema-validation diagnostic', async () => {
  // The timing point lacks the required attribute `location`, and the root never closes.
  const content = new TextEncoder().encode(
    [
      '<SegmentProfile SP_ID="SP-1" SP_VersionMajor="1" SP_Length="1200">',
      '  <SP_Zone><IM_ID>ZZ99</IM_ID></SP_Zone>',
      '  <SP_Points><TimingPoint TP_ID="TP-1"/></SP_Points>',
    ].join('\n'),
  );

  const diagnostics = errors(await lint([{ key: 'broken.xml', content }]));

  expect(diagnostics.map((diagnostic) => diagnostic.ruleId)).toEqual(['well-formedness']);
});

test('a document with empty content gives a well-formedness diagnostic', async () => {
  const diagnostics = errors(await lint([{ key: 'empty.xml', content: new Uint8Array() }]));

  expect(diagnostics).toEqual([
    {
      key: 'empty.xml',
      ruleId: 'well-formedness',
      severity: 'error',
      message: 'Document is empty',
      line: 1,
      column: 1,
      hint: 'Add a root element.',
    },
  ]);
});

test('a follow-on diagnostic has no hint', async () => {
  // The attribute `SP_VersionMajor` has a value without quotes. The engine writes two follow-on
  // sentences after the first one, and they name no cause.
  const content = await fixture('hints/attribute-without-quotes.xml');

  const diagnostics = errors(await lint([{ key: 'broken.xml', content }]));

  expect(diagnostics.map(({ message }) => message)).toEqual([
    'AttValue: " or \' expected',
    'attributes construct error',
    "Couldn't find end of Start Tag SegmentProfile line 2",
  ]);
  expect(diagnostics[0]).toHaveProperty(
    'hint',
    'Put the attribute value in double or single quotes.',
  );
  expect(diagnostics[1]).not.toHaveProperty('hint');
  expect(diagnostics[2]).not.toHaveProperty('hint');
});
