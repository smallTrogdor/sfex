import { expect, test } from 'vitest';
import { lint, type Diagnostic } from '../src/index';
import { errors } from './errors';

/**
 * Builds a SegmentProfile in code, because a fixture of this size does not belong in the
 * repository. The valid timing points take one line each and start on line 4. The lines of
 * `rest` follow them.
 */
function segmentProfile(validPointCount: number, rest: string[]): Uint8Array {
  const validPoints = Array.from(
    { length: validPointCount },
    (_, index) => `    <TimingPoint TP_ID="TP-${index}" location="0"/>`,
  );
  const lines = [
    '<SegmentProfile SP_ID="SP-1" SP_VersionMajor="1" SP_Length="1200">',
    '  <SP_Zone><IM_ID>ZZ99</IM_ID></SP_Zone>',
    '  <SP_Points>',
    ...validPoints,
    ...rest,
  ];
  return new TextEncoder().encode(lines.join('\n'));
}

const closingLines = ['  </SP_Points>', '</SegmentProfile>'];

/** Lints one document and returns the rule id and the line of each diagnostic. */
async function ruleIdsAndLines(
  content: Uint8Array,
): Promise<{ ruleId: Diagnostic['ruleId']; line: number }[]> {
  const diagnostics = errors(await lint([{ key: 'large.xml', content }]));
  return diagnostics.map(({ ruleId, line }) => ({ ruleId, line }));
}

test('a schema violation after line 65 535 gives a diagnostic with the correct line', async () => {
  // The 70 000 valid timing points end on line 70 003.
  const content = segmentProfile(70_000, ['    <TimingPoint TP_ID="broken"/>', ...closingLines]);

  expect(await ruleIdsAndLines(content)).toEqual([{ ruleId: 'schema-validation', line: 70_004 }]);
});

test('schema violations on both sides of line 65 535 give the correct lines', async () => {
  // The 65 530 valid timing points end on line 65 533.
  const content = segmentProfile(65_530, [
    '    <TimingPoint TP_ID="on-65534"/>',
    '    <TimingPoint TP_ID="on-65535"/>',
    '    <TimingPoint TP_ID="on-65536"/>',
    ...closingLines,
  ]);

  expect(await ruleIdsAndLines(content)).toEqual([
    { ruleId: 'schema-validation', line: 65_534 },
    { ruleId: 'schema-validation', line: 65_535 },
    { ruleId: 'schema-validation', line: 65_536 },
  ]);
});

test('the line after line 65 535 does not depend on the layout around the element', async () => {
  // The 70 000 valid timing points end on line 70 003.
  const content = segmentProfile(70_000, [
    '    <!-- <TimingPoint TP_ID="in a comment"/>', // 70 004
    '    -->', // 70 005
    '    <TimingPoint TP_ID="blank lines follow"/>', // 70 006
    '', // 70 007
    '', // 70 008
    '    <TimingPoint TP_ID="child on the same line"><TP_Name name="a > b"/></TimingPoint>', // 70 009
    '    <TimingPoint', // 70 010
    '      TP_ID="start tag ends two lines later"', // 70 011
    '    />', // 70 012
    '    <TimingPoint TP_ID="next to another"/><TimingPoint TP_ID="on the same line"/>', // 70 013
    ...closingLines,
  ]);

  expect(await ruleIdsAndLines(content)).toEqual([
    { ruleId: 'schema-validation', line: 70_006 },
    { ruleId: 'schema-validation', line: 70_009 },
    // The line of an element is the line where its start tag ends, as it is before line 65 535.
    { ruleId: 'schema-validation', line: 70_012 },
    { ruleId: 'schema-validation', line: 70_013 },
    { ruleId: 'schema-validation', line: 70_013 },
  ]);
});

test('an element in a default namespace after line 65 535 gives the correct line', async () => {
  const content = segmentProfile(70_000, [
    '',
    '    <Foreign xmlns="urn:example"/>', // 70 005
    '',
    ...closingLines,
  ]);

  expect(await ruleIdsAndLines(content)).toEqual([{ ruleId: 'schema-validation', line: 70_005 }]);
});

test('an element with a namespace prefix after line 65 535 gives the correct line', async () => {
  const content = segmentProfile(70_000, [
    '',
    '    <example:Foreign xmlns:example="urn:example"/>', // 70 005
    '',
    ...closingLines,
  ]);

  expect(await ruleIdsAndLines(content)).toEqual([{ ruleId: 'schema-validation', line: 70_005 }]);
});

test('a document that stops being well-formed after line 65 535 gives the correct line', async () => {
  // The 70 000 valid timing points end on line 70 003.
  const content = segmentProfile(70_000, [
    '    <TimingPoint TP_ID="wrong-end-tag" location="0"></TimingPoin>',
    ...closingLines,
  ]);

  expect(await ruleIdsAndLines(content)).toEqual([{ ruleId: 'well-formedness', line: 70_004 }]);
});

test('an element with a name outside ASCII after line 65 535 gives the correct line', async () => {
  // The 70 000 valid timing points end on line 70 003.
  const content = segmentProfile(70_000, ['    <B\u00e4r/>', '', ...closingLines]);

  expect(await ruleIdsAndLines(content)).toEqual([{ ruleId: 'schema-validation', line: 70_004 }]);
});

test('a schema violation after line 65 535 in a document with a document type declaration gives the correct line', async () => {
  const segmentProfileContent = segmentProfile(70_000, [
    '    <TimingPoint TP_ID="broken"/>',
    ...closingLines,
  ]);
  // The identifier holds a `>`, which does not end the declaration.
  const declaration = '<!DOCTYPE SegmentProfile SYSTEM "a>b.dtd">\n';
  const content = Buffer.concat([Buffer.from(declaration), segmentProfileContent]);

  // The declaration moves the violation from line 70 004 to line 70 005.
  expect(await ruleIdsAndLines(content)).toEqual([{ ruleId: 'schema-validation', line: 70_005 }]);
});

test('a schema violation after line 65 535 in a UTF-16 document gives the correct line', async () => {
  const utf8 = segmentProfile(70_000, ['    <TimingPoint TP_ID="broken"/>', ...closingLines]);
  // The XML declaration adds no line.
  const text = '\uFEFF<?xml version="1.0" encoding="UTF-16"?>' + new TextDecoder().decode(utf8);

  for (const content of [Buffer.from(text, 'utf16le'), Buffer.from(text, 'utf16le').swap16()]) {
    expect(await ruleIdsAndLines(content)).toEqual([{ ruleId: 'schema-validation', line: 70_004 }]);
  }
});
