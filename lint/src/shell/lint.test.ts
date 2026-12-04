import { afterEach, expect, test, vi } from 'vitest';
import { runEngine, type EngineResult } from '../engine';
import { lint } from './lint';

vi.mock('../engine', () => ({ runEngine: vi.fn() }));

const engine = vi.mocked(runEngine);

afterEach(() => {
  engine.mockReset();
});

const content = new Uint8Array();

const acceptedRoot = { name: 'SegmentProfile', namespace: '', line: 2, path: '/SegmentProfile' };

const schemaFinding = {
  check: 'schema-validation',
  message: "Element 'TimingPoint': The attribute 'location' is required but missing.",
  line: 8,
  path: '/SegmentProfile/SP_Points/TimingPoint[2]',
} as const;

function engineGives(result: EngineResult): void {
  engine.mockReturnValue(result);
}

test('a document that is not well-formed gives only well-formedness diagnostics', async () => {
  engineGives({
    wellFormed: false,
    findings: [{ check: 'well-formedness', message: 'Document is empty', line: 1, column: 1 }],
  });

  const diagnostics = await lint([{ key: 'a.xml', content }]);

  expect(diagnostics.map(({ ruleId }) => ruleId)).toEqual(['well-formedness']);
});

test('a root that is not accepted hides the findings of schema validation', async () => {
  engineGives({
    wellFormed: true,
    root: { ...acceptedRoot, name: 'SP_Points', path: '/SP_Points' },
    findings: [schemaFinding],
  });

  const diagnostics = await lint([{ key: 'a.xml', content }]);

  expect(diagnostics.map(({ ruleId }) => ruleId)).toEqual(['accepted-root']);
});

test('an accepted root lets the findings of schema validation through', async () => {
  engineGives({ wellFormed: true, root: acceptedRoot, findings: [schemaFinding, schemaFinding] });

  const diagnostics = await lint([{ key: 'a.xml', content }]);

  expect(diagnostics.map(({ ruleId, key }) => [ruleId, key])).toEqual([
    ['schema-validation', 'a.xml'],
    ['schema-validation', 'a.xml'],
  ]);
});

test('an accepted root without findings gives no diagnostic', async () => {
  engineGives({ wellFormed: true, root: acceptedRoot, findings: [] });

  expect(await lint([{ key: 'a.xml', content }])).toEqual([]);
});

test('a duplicate key rejects before the engine reads any document', async () => {
  engineGives({ wellFormed: true, root: acceptedRoot, findings: [] });

  await expect(
    lint([
      { key: 'same.xml', content },
      { key: 'same.xml', content },
    ]),
  ).rejects.toThrow("More than one document in the document set has the key 'same.xml'.");
  expect(engine).not.toHaveBeenCalled();
});

test('keys that differ only in case are different keys', async () => {
  engineGives({ wellFormed: true, root: acceptedRoot, findings: [] });

  await expect(
    lint([
      { key: 'a.xml', content },
      { key: 'A.xml', content },
    ]),
  ).resolves.toEqual([]);
  expect(engine).toHaveBeenCalledTimes(2);
});

test('the empty string is a key like any other', async () => {
  engineGives({ wellFormed: true, root: acceptedRoot, findings: [schemaFinding] });

  const diagnostics = await lint([{ key: '', content }]);

  expect(diagnostics.map(({ key }) => key)).toEqual(['']);
});

test('an engine fault rejects the call', async () => {
  engine.mockImplementation(() => {
    throw new Error('engine fault');
  });

  await expect(lint([{ key: 'a.xml', content }])).rejects.toThrow('engine fault');
});
