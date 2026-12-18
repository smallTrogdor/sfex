import { expect, test } from 'vitest';
import { lint, type Diagnostic, type LintDocument } from '../src/index';
import { errors } from './errors';
import { fixture } from './fixtures';

/** A valid document, one with a schema violation and one that is not well-formed. */
async function mixedSet(): Promise<[LintDocument, LintDocument, LintDocument]> {
  return [
    { key: 'valid.xml', content: await fixture('segment-profile-valid.xml') },
    { key: 'schema.xml', content: await fixture('segment-profile-missing-attribute.xml') },
    { key: 'syntax.xml', content: await fixture('segment-profile-mismatched-tag.xml') },
  ];
}

const schemaDiagnostic: DocumentDiagnostic = {
  key: 'schema.xml',
  ruleId: 'schema-validation',
  severity: 'error',
  message: "Element 'TimingPoint': The attribute 'location' is required but missing.",
  line: 8,
  path: '/SegmentProfile/SP_Points/TimingPoint[2]',
  hint: "Add the attribute 'location' to 'TimingPoint'.",
};

const syntaxDiagnostic: DocumentDiagnostic = {
  key: 'syntax.xml',
  ruleId: 'well-formedness',
  severity: 'error',
  message: 'Opening and ending tag mismatch: IM_ID line 4 and IM_Id',
  line: 4,
  column: 24,
  hint: "Change the end tag 'IM_Id' to 'IM_ID', or close 'IM_ID', opened in line 4, before it.",
};

type DocumentDiagnostic = ReturnType<typeof errors>[number];

/** Groups the errors by the key of their document. */
function byKey(diagnostics: Diagnostic[]): Map<string, DocumentDiagnostic[]> {
  const groups = new Map<string, DocumentDiagnostic[]>();
  for (const diagnostic of errors(diagnostics)) {
    groups.set(diagnostic.key, [...(groups.get(diagnostic.key) ?? []), diagnostic]);
  }
  return groups;
}

/** The diagnostics of `mixedSet`, grouped by key. The valid document has none. */
const mixedSetDiagnostics = new Map([
  ['schema.xml', [schemaDiagnostic]],
  ['syntax.xml', [syntaxDiagnostic]],
]);

test('in a document set with several documents, each diagnostic carries the key of its document', async () => {
  const diagnostics = await lint(await mixedSet());

  expect(byKey(diagnostics)).toEqual(mixedSetDiagnostics);
});

test('a document with a schema violation does not change the result for a valid document in the same document set', async () => {
  const [valid, schema] = await mixedSet();

  const diagnostics = await lint([schema, valid]);

  expect(errors(diagnostics)).toEqual([schemaDiagnostic]);
});

test('reordering the documents in a document set gives the same diagnostics for each document', async () => {
  const [valid, schema, syntax] = await mixedSet();

  const backward = await lint([syntax, schema, valid]);
  const rotated = await lint([schema, syntax, valid]);

  expect(byKey(backward)).toEqual(mixedSetDiagnostics);
  expect(byKey(rotated)).toEqual(mixedSetDiagnostics);
});

test('a document set in which two documents have the same key makes the call reject with an error that names the key', async () => {
  const content = await fixture('segment-profile-valid.xml');

  const result = lint([
    { key: 'a.xml', content },
    { key: 'same.xml', content },
    { key: 'same.xml', content },
  ]);

  await expect(result).rejects.toThrow(/'same\.xml'/);
});

test('an empty document set gives one warning that the Journey file set has no JourneyProfile', async () => {
  const diagnostics = await lint([]);

  expect(diagnostics).toEqual([
    {
      key: null,
      ruleId: 'journey-profile-present',
      severity: 'warning',
      message: 'The Journey has no JourneyProfile.',
      hint: 'Add a JourneyProfile that references the SegmentProfiles of the Journey.',
    },
  ]);
});

test('a problem inside a document gives a diagnostic and never makes the call reject', async () => {
  const encode = (text: string): Uint8Array => new TextEncoder().encode(text);
  // Each entity expands to ten of the previous one, which the engine stops as amplification.
  const entities = ['<!ENTITY e0 "aaaaaaaaaa">'];
  for (let level = 1; level <= 8; level++) {
    entities.push(`<!ENTITY e${level} "${`&e${level - 1};`.repeat(10)}">`);
  }

  const diagnostics = await lint([
    {
      key: 'unsupported-encoding.xml',
      content: encode('<?xml version="1.0" encoding="X-NONE"?><a/>'),
    },
    {
      key: 'invalid-bytes.xml',
      content: new Uint8Array([0x3c, 0x61, 0x3e, 0xff, 0xfe, 0x3c, 0x2f, 0x61, 0x3e]),
    },
    { key: 'amplification.xml', content: encode(`<!DOCTYPE a [${entities.join('')}]><a>&e8;</a>`) },
    { key: 'deep.xml', content: encode('<a>'.repeat(1000) + '</a>'.repeat(1000)) },
    { key: 'unknown-root.xml', content: encode('<Unknown/>') },
  ]);

  const ruleIdsByKey = new Map(
    [...byKey(diagnostics)].map(([key, ofDocument]) => [
      key,
      ofDocument.map(({ ruleId }) => ruleId),
    ]),
  );
  expect(ruleIdsByKey).toEqual(
    new Map([
      ['unsupported-encoding.xml', ['well-formedness']],
      ['invalid-bytes.xml', ['well-formedness']],
      ['amplification.xml', ['well-formedness']],
      ['deep.xml', ['well-formedness']],
      ['unknown-root.xml', ['accepted-root']],
    ]),
  );
});
