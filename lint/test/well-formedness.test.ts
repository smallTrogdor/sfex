import { expect, test } from 'vitest';
import { lint } from '../src/index';
import { fixture } from './fixtures';

test('a document that is not well-formed gives a diagnostic with a line and a column', async () => {
  const content = await fixture('segment-profile-mismatched-tag.xml');

  const diagnostics = await lint([{ key: 'broken.xml', content }]);

  expect(diagnostics).toEqual([
    {
      key: 'broken.xml',
      ruleId: 'well-formedness',
      severity: 'error',
      message: 'Opening and ending tag mismatch: IM_ID line 4 and IM_Id',
      line: 4,
      column: 24,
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

  const diagnostics = await lint([{ key: 'broken.xml', content }]);

  expect(diagnostics.map((diagnostic) => diagnostic.ruleId)).toEqual(['well-formedness']);
});

test('a document with empty content gives a well-formedness diagnostic', async () => {
  const diagnostics = await lint([{ key: 'empty.xml', content: new Uint8Array() }]);

  expect(diagnostics).toEqual([
    {
      key: 'empty.xml',
      ruleId: 'well-formedness',
      severity: 'error',
      message: 'Document is empty',
      line: 1,
      column: 1,
    },
  ]);
});
