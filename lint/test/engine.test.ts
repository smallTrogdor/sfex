import { XmlDocument, type XmlElement, XsdValidator } from 'libxml2-wasm';
import { afterEach, expect, test, vi } from 'vitest';
import { runEngine } from '../src/engine';
import { lint } from '../src/index';
import { fixture } from './fixtures';
import { SCHEMA_HINT_CASES } from './schema-hint-cases';
import { WELL_FORMEDNESS_HINT_CASES } from './well-formedness-hint-cases';

afterEach(() => {
  vi.restoreAllMocks();
});

function bytes(...lines: string[]): Uint8Array {
  return new TextEncoder().encode(lines.join('\n'));
}

test('a document that is not well-formed gives well-formedness findings and no root', async () => {
  const content = await fixture('segment-profile-mismatched-tag.xml');

  expect(runEngine(content)).toEqual({
    wellFormed: false,
    findings: [
      {
        check: 'well-formedness',
        message: 'Opening and ending tag mismatch: IM_ID line 4 and IM_Id',
        line: 4,
        column: 24,
      },
    ],
  });
});

test('a well-formed document gives schema findings and the root element', async () => {
  const content = await fixture('segment-profile-missing-attribute.xml');

  expect(runEngine(content)).toEqual({
    wellFormed: true,
    root: { name: 'SegmentProfile', namespace: '', line: 2, path: '/SegmentProfile' },
    findings: [
      {
        check: 'schema-validation',
        message: "Element 'TimingPoint': The attribute 'location' is required but missing.",
        line: 8,
        path: '/SegmentProfile/SP_Points/TimingPoint[2]',
      },
    ],
  });
});

test('schema validation runs on a document whose root is not an accepted root', () => {
  // The XSD declares `SP_Points` as a root, but lint does not accept it.
  const content = bytes('<SP_Points>', '  <TimingPoint TP_ID="TP-1"/>', '</SP_Points>');

  expect(runEngine(content)).toEqual({
    wellFormed: true,
    root: { name: 'SP_Points', namespace: '', line: 1, path: '/SP_Points' },
    findings: [
      {
        check: 'schema-validation',
        message: "Element 'TimingPoint': The attribute 'location' is required but missing.",
        line: 2,
        path: '/SP_Points/TimingPoint',
      },
    ],
  });
});

test.each([
  ['in a default namespace', '<TimingPoint xmlns="urn:example:other"/>', 'TimingPoint', '/*'],
  [
    'with a namespace prefix',
    '<o:TimingPoint xmlns:o="urn:example:other"/>',
    'TimingPoint',
    '/o:TimingPoint',
  ],
])('a root %s has its namespace and the path that the engine writes', (_, xml, name, path) => {
  const result = runEngine(bytes(xml));

  expect(result.wellFormed && result.root).toEqual({
    name,
    namespace: 'urn:example:other',
    line: 1,
    path,
  });
  // The engine writes the same path in the finding about the root.
  expect(result.findings.map((finding) => 'path' in finding && finding.path)).toEqual([path]);
});

test('the root and the schema findings after line 65 535 have the correct lines', () => {
  const comments = Array.from({ length: 70_000 }, () => '<!-- A comment before the root. -->');
  // The root lacks the attribute `SP_Length` and the child `SP_Zone`, and its start tag spans two lines.
  const content = bytes(...comments, '<SegmentProfile SP_ID="SP-1"', '    SP_VersionMajor="1"/>');

  const result = runEngine(content);

  expect(result.wellFormed && result.root.line).toBe(70_002);
  expect(result.findings.map(({ line }) => line)).toEqual([70_002, 70_002]);
});

test('an engine fault rejects lint and releases the memory of the document', async () => {
  const content = await fixture('segment-profile-valid.xml');
  // The validator also accepts an element. The facade passes it the parsed document.
  let validated: XmlDocument | XmlElement | undefined;
  vi.spyOn(XsdValidator.prototype, 'validate').mockImplementation((xml) => {
    validated = xml;
    throw new Error('engine fault');
  });
  const dispose = vi.spyOn(XmlDocument.prototype, 'dispose');

  await expect(lint([{ key: 'valid.xml', content }])).rejects.toThrow('engine fault');

  expect(validated).toBeInstanceOf(XmlDocument);
  expect(dispose.mock.contexts).toContain(validated);
});

test.each(SCHEMA_HINT_CASES)('$name gives the message of the case table', async (hintCase) => {
  const result = runEngine(await fixture(hintCase.fixture));

  expect(result.findings.map(({ message }) => message)).toEqual([hintCase.message]);
});

test.each(WELL_FORMEDNESS_HINT_CASES)(
  '$name gives the message of the case table',
  async (hintCase) => {
    const result = runEngine(await fixture(hintCase.fixture));

    expect(result.findings.map(({ message }) => message)).toEqual([
      hintCase.message,
      ...(hintCase.followOns ?? []),
    ]);
  },
);
