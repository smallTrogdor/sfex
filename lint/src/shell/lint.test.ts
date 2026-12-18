import { afterEach, expect, test, vi } from 'vitest';
import { runEngine, type EngineResult } from '../engine';
import type { Diagnostic, SegmentProfileReference } from '../model';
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

const noFacts = {
  journeyProfiles: 0,
  segmentProfiles: [],
  segmentProfileReferences: [],
  trainCharacteristics: [],
  trainCharacteristicsRefs: [],
};

function engineGives(result: EngineResult): void {
  engine.mockReturnValue(result);
}

/**
 * Drops the diagnostic about the Journey file set as a whole. A Journey file set without a
 * JourneyProfile gets one, and the tests that use this helper are about the documents.
 */
function aboutDocuments(diagnostics: Diagnostic[]): Diagnostic[] {
  return diagnostics.filter(({ key }) => key !== null);
}

test('a document that is not well-formed gives only well-formedness diagnostics', async () => {
  engineGives({
    wellFormed: false,
    findings: [{ check: 'well-formedness', message: 'Document is empty', line: 1, column: 1 }],
  });

  const diagnostics = aboutDocuments(await lint([{ key: 'a.xml', content }]));

  expect(diagnostics.map(({ ruleId }) => ruleId)).toEqual(['well-formedness']);
});

test('a root that is not accepted hides the findings of schema validation', async () => {
  engineGives({
    wellFormed: true,
    facts: noFacts,
    root: { ...acceptedRoot, name: 'SP_Points', path: '/SP_Points' },
    findings: [schemaFinding],
  });

  const diagnostics = aboutDocuments(await lint([{ key: 'a.xml', content }]));

  expect(diagnostics.map(({ ruleId }) => ruleId)).toEqual(['accepted-root']);
});

test('an AcceptedRoot lets the findings of schema validation through', async () => {
  engineGives({
    wellFormed: true,
    facts: noFacts,
    root: acceptedRoot,
    findings: [schemaFinding, schemaFinding],
  });

  const diagnostics = aboutDocuments(await lint([{ key: 'a.xml', content }]));

  expect(diagnostics.map(({ ruleId, key }) => [ruleId, key])).toEqual([
    ['schema-validation', 'a.xml'],
    ['schema-validation', 'a.xml'],
  ]);
});

test('an AcceptedRoot without findings gives no diagnostic', async () => {
  engineGives({ wellFormed: true, facts: noFacts, root: acceptedRoot, findings: [] });

  expect(aboutDocuments(await lint([{ key: 'a.xml', content }]))).toEqual([]);
});

test('a duplicate key rejects before the engine reads any document', async () => {
  engineGives({ wellFormed: true, facts: noFacts, root: acceptedRoot, findings: [] });

  await expect(
    lint([
      { key: 'same.xml', content },
      { key: 'same.xml', content },
    ]),
  ).rejects.toThrow("More than one document in the document set has the key 'same.xml'.");
  expect(engine).not.toHaveBeenCalled();
});

test('keys that differ only in case are different keys', async () => {
  engineGives({ wellFormed: true, facts: noFacts, root: acceptedRoot, findings: [] });

  const diagnostics = await lint([
    { key: 'a.xml', content },
    { key: 'A.xml', content },
  ]);

  expect(aboutDocuments(diagnostics)).toEqual([]);
  expect(engine).toHaveBeenCalledTimes(2);
});

test('the empty string is a key like any other', async () => {
  engineGives({ wellFormed: true, facts: noFacts, root: acceptedRoot, findings: [schemaFinding] });

  const diagnostics = aboutDocuments(await lint([{ key: '', content }]));

  expect(diagnostics.map(({ key }) => key)).toEqual(['']);
});

test('an engine fault rejects the call', async () => {
  engine.mockImplementation(() => {
    throw new Error('engine fault');
  });

  await expect(lint([{ key: 'a.xml', content }])).rejects.toThrow('engine fault');
});

const missingReference: SegmentProfileReference = {
  id: 'SP_A',
  versionMajor: '1',
  line: 4,
  path: '/JourneyProfile/SegmentProfileReference',
  timingPointConstraints: [],
};

const segmentProfile = {
  id: 'SP_A',
  versionMajor: '1',
  line: 2,
  path: '/SegmentProfile',
  timingPoints: [],
  signals: [],
};

test('the domain rules run on the facts of every document with an AcceptedRoot, also with schema findings', async () => {
  engine
    .mockReturnValueOnce({
      wellFormed: true,
      root: { ...acceptedRoot, name: 'JourneyProfile', path: '/JourneyProfile' },
      findings: [],
      facts: { ...noFacts, journeyProfiles: 1, segmentProfileReferences: [missingReference] },
    })
    .mockReturnValueOnce({
      wellFormed: true,
      root: acceptedRoot,
      findings: [schemaFinding],
      facts: { ...noFacts, segmentProfiles: [{ ...segmentProfile, versionMajor: 'a' }] },
    });

  const diagnostics = await lint([
    { key: 'jp.xml', content },
    { key: 'sp.xml', content },
  ]);

  expect(diagnostics.map(({ ruleId, key }) => [ruleId, key])).toEqual([
    ['schema-validation', 'sp.xml'],
    ['segment-profile-reference-match', 'jp.xml'],
    ['version-integer', 'sp.xml'],
    ['segment-profile-referenced', 'sp.xml'],
  ]);
});

test('timing-point-constraints-match skips the constraints of a reference that segment-profile-reference-match did not resolve', async () => {
  const constraints = {
    timingPointId: 'TP_9',
    line: 5,
    path: '/JourneyProfile/SegmentProfileReference/TimingPointConstraints',
  };
  const journeyProfileWith = (reference: SegmentProfileReference): EngineResult => ({
    wellFormed: true,
    root: { ...acceptedRoot, name: 'JourneyProfile', path: '/JourneyProfile' },
    findings: [],
    facts: { ...noFacts, journeyProfiles: 1, segmentProfileReferences: [reference] },
  });
  engine
    .mockReturnValueOnce(
      journeyProfileWith({ ...missingReference, timingPointConstraints: [constraints] }),
    )
    .mockReturnValueOnce(
      journeyProfileWith({
        ...missingReference,
        id: 'SP_MISSING',
        timingPointConstraints: [constraints],
      }),
    )
    .mockReturnValueOnce({
      wellFormed: true,
      root: acceptedRoot,
      findings: [],
      facts: { ...noFacts, segmentProfiles: [segmentProfile] },
    });

  const diagnostics = await lint([
    { key: 'resolved.xml', content },
    { key: 'unresolved.xml', content },
    { key: 'sp.xml', content },
  ]);

  expect(diagnostics.map(({ ruleId, key }) => [ruleId, key])).toEqual([
    ['segment-profile-reference-match', 'unresolved.xml'],
    ['timing-point-constraints-match', 'resolved.xml'],
  ]);
});

test('the diagnostic about a Journey file set without a JourneyProfile follows the diagnostics of the documents', async () => {
  engineGives({ wellFormed: true, facts: noFacts, root: acceptedRoot, findings: [schemaFinding] });

  const diagnostics = await lint([{ key: 'a.xml', content }]);

  expect(diagnostics.map(({ ruleId, key }) => [ruleId, key])).toEqual([
    ['schema-validation', 'a.xml'],
    ['journey-profile-present', null],
  ]);
});

test('a SegmentProfile in another document resolves a reference', async () => {
  engine
    .mockReturnValueOnce({
      wellFormed: true,
      root: { ...acceptedRoot, name: 'JourneyProfile', path: '/JourneyProfile' },
      findings: [],
      facts: { ...noFacts, journeyProfiles: 1, segmentProfileReferences: [missingReference] },
    })
    .mockReturnValueOnce({
      wellFormed: true,
      root: acceptedRoot,
      findings: [],
      facts: { ...noFacts, segmentProfiles: [segmentProfile] },
    });

  const diagnostics = await lint([
    { key: 'jp.xml', content },
    { key: 'sp.xml', content },
  ]);

  expect(diagnostics).toEqual([]);
});

test('a document whose root is not accepted adds no facts to the Journey file set', async () => {
  engine
    .mockReturnValueOnce({
      wellFormed: true,
      root: { ...acceptedRoot, name: 'JourneyProfile', path: '/JourneyProfile' },
      findings: [],
      facts: { ...noFacts, journeyProfiles: 1, segmentProfileReferences: [missingReference] },
    })
    .mockReturnValueOnce({
      wellFormed: true,
      root: { ...acceptedRoot, name: 'SP_Points', path: '/SP_Points' },
      findings: [],
      facts: { ...noFacts, segmentProfiles: [segmentProfile] },
    });

  const diagnostics = await lint([
    { key: 'jp.xml', content },
    { key: 'points.xml', content },
  ]);

  expect(diagnostics.map(({ ruleId, key }) => [ruleId, key])).toEqual([
    ['accepted-root', 'points.xml'],
    ['segment-profile-reference-match', 'jp.xml'],
  ]);
});
