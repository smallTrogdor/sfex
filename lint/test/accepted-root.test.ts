import { expect, test } from 'vitest';
import { lint } from '../src/index';
import { errors } from './errors';
import { fixture } from './fixtures';

/** The hint of every accepted-root diagnostic. */
const ACCEPTED_ROOT_HINT =
  "Change the root element to one of 'JourneyProfile', 'SegmentProfile', 'TrainCharacteristics', 'RelatedTrainInformation', 'G2B_EventPayload', 'SFERA_G2B_ReplyMessage', 'SFERA_G2B_EventMessage'. An accepted root has no namespace.";

function bytes(...lines: string[]): Uint8Array {
  return new TextEncoder().encode(lines.join('\n'));
}

async function lintOne(content: Uint8Array): Promise<ReturnType<typeof errors>> {
  return errors(await lint([{ key: 'document.xml', content }]));
}

test('a root that the XSD declares but that is not an accepted root gives one diagnostic', async () => {
  const content = bytes(
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!-- A timing point on its own. -->',
    '<TimingPoint TP_ID="TP-1" location="0"/>',
  );

  expect(await lintOne(content)).toEqual([
    {
      key: 'document.xml',
      ruleId: 'accepted-root',
      severity: 'error',
      message: "The root element 'TimingPoint' is not an accepted root.",
      line: 3,
      hint: ACCEPTED_ROOT_HINT,
    },
  ]);
});

test('a root that the XSD does not know gives one accepted-root diagnostic and no schema-validation diagnostic', async () => {
  const content = bytes('<Timetable>', '  <Stop/>', '</Timetable>');

  expect(await lintOne(content)).toEqual([
    {
      key: 'document.xml',
      ruleId: 'accepted-root',
      severity: 'error',
      message: "The root element 'Timetable' is not an accepted root.",
      line: 1,
      hint: ACCEPTED_ROOT_HINT,
    },
  ]);
});

test('a document whose root is not accepted gives no schema-validation diagnostic', async () => {
  // The XSD declares `SP_Points` as a root. The timing point lacks the required attribute
  // `location`, which schema validation reports under an accepted root.
  const content = bytes('<SP_Points>', '  <TimingPoint TP_ID="TP-1"/>', '</SP_Points>');

  const diagnostics = await lintOne(content);

  expect(diagnostics.map(({ ruleId }) => ruleId)).toEqual(['accepted-root']);
});

test('the name of an accepted root in a namespace is not an accepted root', async () => {
  // The SFERA XSD has no target namespace, so it does not know this element.
  const content = bytes('<SegmentProfile xmlns="urn:example:other"/>');

  expect(await lintOne(content)).toEqual([
    {
      key: 'document.xml',
      ruleId: 'accepted-root',
      severity: 'error',
      message:
        "The root element 'SegmentProfile' in the namespace 'urn:example:other' is not an accepted root.",
      line: 1,
      hint: ACCEPTED_ROOT_HINT,
    },
  ]);
});

test('the diagnostic has the line where the start tag of the root ends', async () => {
  const content = bytes('<TimingPoint', '  TP_ID="TP-1"', '  location="0"/>');

  const diagnostics = await lintOne(content);

  expect(diagnostics.map(({ ruleId, line }) => ({ ruleId, line }))).toEqual([
    { ruleId: 'accepted-root', line: 3 },
  ]);
});

test.each([
  ['with no namespace', '<TimingPoint TP_ID="TP-1" location="0">', '</TimingPoint>'],
  ['in a default namespace', '<TimingPoint xmlns="urn:example:other">', '</TimingPoint>'],
  ['with a namespace prefix', '<o:TimingPoint xmlns:o="urn:example:other">', '</o:TimingPoint>'],
])(
  'a root %s after line 65 535 gives a diagnostic with the correct line',
  async (_, start, end) => {
    const comments = Array.from({ length: 70_000 }, () => '<!-- A comment before the root. -->');
    const content = bytes(...comments, start, end);

    const diagnostics = await lintOne(content);

    expect(diagnostics.map(({ ruleId, line }) => ({ ruleId, line }))).toEqual([
      { ruleId: 'accepted-root', line: 70_001 },
    ]);
  },
);

test.each([
  'JourneyProfile',
  'SegmentProfile',
  'TrainCharacteristics',
  'RelatedTrainInformation',
  'G2B_EventPayload',
  'SFERA_G2B_ReplyMessage',
  'SFERA_G2B_EventMessage',
])('the accepted root %s gives no accepted-root diagnostic', async (root) => {
  const diagnostics = await lintOne(bytes(`<${root}/>`));

  expect(diagnostics.map(({ ruleId }) => ruleId)).not.toContain('accepted-root');
});

test.each([
  'SFERA_B2G_EventMessage',
  'SFERA_B2G_ReplyMessage',
  'SFERA_B2G_RequestMessage',
  'SFERA_G2B_RequestMessage',
  'SFERA_G2B_DI_EventMessage',
  'SFERA_G2B_FTC_EventMessage',
])('the message %s is not an accepted root', async (root) => {
  expect(await lintOne(bytes(`<${root}/>`))).toEqual([
    {
      key: 'document.xml',
      ruleId: 'accepted-root',
      severity: 'error',
      message: `The root element '${root}' is not an accepted root.`,
      line: 1,
      hint: ACCEPTED_ROOT_HINT,
    },
  ]);
});

test('a document that is not well-formed gives no accepted-root diagnostic', async () => {
  // The root is not an accepted root, and it never closes.
  const content = bytes('<TimingPoint TP_ID="TP-1" location="0">');

  const diagnostics = await lintOne(content);

  expect(diagnostics.map(({ ruleId }) => ruleId)).toEqual(['well-formedness']);
});

test('a document with an accepted root and a schema violation gives the schema-validation diagnostic only', async () => {
  const content = await fixture('segment-profile-missing-attribute.xml');

  const diagnostics = await lintOne(content);

  expect(diagnostics.map(({ ruleId }) => ruleId)).toEqual(['schema-validation']);
});
