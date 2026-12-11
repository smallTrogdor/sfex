import { XmlDocument, type XmlElement, XsdValidator } from 'libxml2-wasm';
import { afterEach, expect, test, vi } from 'vitest';
import { fixture } from '../../test';
import { runEngine } from './engine';

afterEach(() => {
  vi.restoreAllMocks();
});

function bytes(...lines: string[]): Uint8Array {
  return new TextEncoder().encode(lines.join('\n'));
}

const noFacts = {
  journeyProfiles: 0,
  segmentProfiles: [],
  segmentProfileReferences: [],
  trainCharacteristics: [],
  trainCharacteristicsRefs: [],
};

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
    facts: {
      ...noFacts,
      segmentProfiles: [
        {
          id: 'SP-1',
          versionMajor: '1',
          line: 2,
          path: '/SegmentProfile',
          timingPoints: [
            { id: 'TP-1', line: 7, path: '/SegmentProfile/SP_Points/TimingPoint[1]' },
            { id: 'TP-2', line: 8, path: '/SegmentProfile/SP_Points/TimingPoint[2]' },
          ],
          signals: [],
        },
      ],
    },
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
    facts: noFacts,
  });
});

test('a reply message gives the facts of its JourneyProfiles, SegmentProfiles and TrainCharacteristics', () => {
  const content = bytes(
    '<SFERA_G2B_ReplyMessage>',
    '  <G2B_ReplyPayload>',
    '    <JourneyProfile>',
    '      <SegmentProfileReference SP_ID="SP_A" SP_VersionMajor="1" SP_VersionMinor="0">',
    '        <TrainCharacteristicsRef TC_ID="TC_A" TC_VersionMajor=" 2"/>',
    '      </SegmentProfileReference>',
    '      <SegmentProfileReference SP_VersionMajor="1"/>',
    '    </JourneyProfile>',
    '    <JourneyProfile>',
    '      <SegmentProfileReference SP_ID="SP_B" SP_VersionMajor="03"/>',
    '    </JourneyProfile>',
    '    <SegmentProfile SP_ID="SP_A" SP_VersionMajor="1" SP_VersionMinor="0"/>',
    '    <TrainCharacteristics TC_ID="TC_A" TC_VersionMajor="2" TC_VersionMinor="1"/>',
    '  </G2B_ReplyPayload>',
    '</SFERA_G2B_ReplyMessage>',
  );

  const result = runEngine(content);

  // The reference without `SP_ID` has no fact, because schema validation reports it.
  const payload = '/SFERA_G2B_ReplyMessage/G2B_ReplyPayload';
  expect(result.wellFormed && result.facts).toEqual({
    journeyProfiles: 2,
    segmentProfiles: [
      {
        id: 'SP_A',
        versionMajor: '1',
        versionMinor: '0',
        line: 12,
        path: `${payload}/SegmentProfile`,
        timingPoints: [],
        signals: [],
      },
    ],
    segmentProfileReferences: [
      {
        id: 'SP_A',
        versionMajor: '1',
        versionMinor: '0',
        line: 4,
        path: `${payload}/JourneyProfile[1]/SegmentProfileReference[1]`,
        timingPointConstraints: [],
      },
      {
        id: 'SP_B',
        versionMajor: '03',
        line: 10,
        path: `${payload}/JourneyProfile[2]/SegmentProfileReference`,
        timingPointConstraints: [],
      },
    ],
    trainCharacteristics: [
      {
        id: 'TC_A',
        versionMajor: '2',
        versionMinor: '1',
        line: 13,
        path: `${payload}/TrainCharacteristics`,
      },
    ],
    trainCharacteristicsRefs: [
      {
        id: 'TC_A',
        versionMajor: ' 2',
        line: 5,
        path: `${payload}/JourneyProfile[1]/SegmentProfileReference[1]/TrainCharacteristicsRef`,
      },
    ],
  });
});

test('the path of a fact is the path that schema validation writes for the same element', () => {
  // Each JourneyProfile lacks `TrainIdentification`, so schema validation reports its reference.
  const content = bytes(
    '<G2B_EventPayload>',
    '  <JourneyProfile>',
    '    <SegmentProfileReference SP_ID="SP_A" SP_VersionMajor="1"/>',
    '  </JourneyProfile>',
    '  <JourneyProfile>',
    '    <SegmentProfileReference SP_ID="SP_B" SP_VersionMajor="1"/>',
    '  </JourneyProfile>',
    '</G2B_EventPayload>',
  );

  const result = runEngine(content);

  const paths = result.wellFormed
    ? result.facts.segmentProfileReferences.map(({ path }) => path)
    : [];
  expect(paths).toEqual([
    '/G2B_EventPayload/JourneyProfile[1]/SegmentProfileReference',
    '/G2B_EventPayload/JourneyProfile[2]/SegmentProfileReference',
  ]);
  expect(result.findings.map((finding) => 'path' in finding && finding.path)).toEqual(paths);
});

test('an element in a namespace gives no fact', () => {
  const content = bytes(
    '<JourneyProfile>',
    '  <SegmentProfileReference xmlns="urn:example:other" SP_ID="SP_A" SP_VersionMajor="1"/>',
    '  <o:SegmentProfileReference xmlns:o="urn:example:other" SP_ID="SP_A" SP_VersionMajor="1"/>',
    '  <JourneyProfile xmlns="urn:example:other"/>',
    '</JourneyProfile>',
  );

  const result = runEngine(content);

  expect(result.wellFormed && result.facts).toEqual({ ...noFacts, journeyProfiles: 1 });
});

test('a JourneyProfile without SegmentProfileReferences counts as a JourneyProfile', () => {
  const content = bytes('<JourneyProfile>', '  <TrainIdentification/>', '</JourneyProfile>');

  const result = runEngine(content);

  expect(result.wellFormed && result.facts).toEqual({ ...noFacts, journeyProfiles: 1 });
});

test('a SegmentProfileReference inside an AlternativeItinerary gives a fact', () => {
  const content = bytes(
    '<JourneyProfile>',
    '  <AlternativeItinerary name="detour">',
    '    <SegmentProfileReference SP_ID="SP_A" SP_VersionMajor="1"/>',
    '  </AlternativeItinerary>',
    '</JourneyProfile>',
  );

  const result = runEngine(content);

  expect(result.wellFormed && result.facts).toEqual({
    ...noFacts,
    journeyProfiles: 1,
    segmentProfileReferences: [
      {
        id: 'SP_A',
        versionMajor: '1',
        line: 3,
        path: '/JourneyProfile/AlternativeItinerary/SegmentProfileReference',
        timingPointConstraints: [],
      },
    ],
  });
});

test('a SegmentProfileReference outside a JourneyProfile gives no fact', () => {
  const content = bytes('<SegmentProfileReference SP_ID="SP_A" SP_VersionMajor="1"/>');

  const result = runEngine(content);

  expect(result.wellFormed && result.facts).toEqual(noFacts);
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
  expect(result.wellFormed && result.facts.segmentProfiles.map(({ line }) => line)).toEqual([
    70_002,
  ]);
});

test('a SegmentProfile gives its TimingPoints and Signals, and a SegmentProfileReference gives its TimingPointConstraints', () => {
  const content = bytes(
    '<SFERA_G2B_ReplyMessage>',
    '  <G2B_ReplyPayload>',
    '    <JourneyProfile>',
    '      <SegmentProfileReference SP_ID="SP_A" SP_VersionMajor="1">',
    '        <TimingPointConstraints>',
    '          <TimingPointReference>',
    '            <TP_ID_Reference TP_ID="TP_1"/>',
    '          </TimingPointReference>',
    '        </TimingPointConstraints>',
    '        <TimingPointConstraints TP_StopSkipPass="Stopping_Point">',
    '          <TimingPointReference>',
    '            <TimingPointZoneReference/>',
    '          </TimingPointReference>',
    '        </TimingPointConstraints>',
    '        <TimingPointConstraints>',
    '          <TimingPointReference>',
    '            <TP_ID_Reference TP_ID="TP_2"/>',
    '          </TimingPointReference>',
    '        </TimingPointConstraints>',
    '      </SegmentProfileReference>',
    '    </JourneyProfile>',
    '    <SegmentProfile SP_ID="SP_A" SP_VersionMajor="1">',
    '      <SP_Points>',
    '        <TimingPoint TP_ID="TP_1" location="0"/>',
    '        <TimingPoint location="10"/>',
    '        <TimingPoint TP_ID="TP_2" location="20"/>',
    '        <Signal>',
    '          <Signal_ID signal_ID_Physical="S_1" location="5"/>',
    '        </Signal>',
    '        <Signal>',
    '          <Signal_ID location="6"/>',
    '        </Signal>',
    '        <Signal/>',
    '      </SP_Points>',
    '    </SegmentProfile>',
    '  </G2B_ReplyPayload>',
    '</SFERA_G2B_ReplyMessage>',
  );

  const result = runEngine(content);

  // A TimingPoint without `TP_ID`, a Signal without `signal_ID_Physical` and a constraint on a
  // TimingPointZone have no fact.
  const payload = '/SFERA_G2B_ReplyMessage/G2B_ReplyPayload';
  const reference = `${payload}/JourneyProfile/SegmentProfileReference`;
  const points = `${payload}/SegmentProfile/SP_Points`;
  expect(result.wellFormed && result.facts.segmentProfileReferences).toEqual([
    {
      id: 'SP_A',
      versionMajor: '1',
      line: 4,
      path: reference,
      timingPointConstraints: [
        { timingPointId: 'TP_1', line: 5, path: `${reference}/TimingPointConstraints[1]` },
        { timingPointId: 'TP_2', line: 15, path: `${reference}/TimingPointConstraints[3]` },
      ],
    },
  ]);
  expect(result.wellFormed && result.facts.segmentProfiles).toEqual([
    {
      id: 'SP_A',
      versionMajor: '1',
      line: 22,
      path: `${payload}/SegmentProfile`,
      timingPoints: [
        { id: 'TP_1', line: 24, path: `${points}/TimingPoint[1]` },
        { id: 'TP_2', line: 26, path: `${points}/TimingPoint[3]` },
      ],
      signals: [{ physicalId: 'S_1', line: 27, path: `${points}/Signal[1]` }],
    },
  ]);
});

test('a TimingPoint, a Signal and a TimingPointConstraints after line 65 535 have the correct lines', () => {
  const comments = Array.from({ length: 70_000 }, () => '<!-- A comment before the root. -->');
  const content = bytes(
    ...comments,
    '<G2B_EventPayload>',
    '  <JourneyProfile>',
    '    <SegmentProfileReference SP_ID="SP_A" SP_VersionMajor="1">',
    '      <TimingPointConstraints>',
    '        <TimingPointReference>',
    '          <TP_ID_Reference TP_ID="TP_1"/>',
    '        </TimingPointReference>',
    '      </TimingPointConstraints>',
    '    </SegmentProfileReference>',
    '  </JourneyProfile>',
    '  <SegmentProfile SP_ID="SP_A" SP_VersionMajor="1">',
    '    <SP_Points>',
    '      <TimingPoint TP_ID="TP_1" location="0"/>',
    '      <Signal>',
    '        <Signal_ID signal_ID_Physical="S_1" location="5"/>',
    '      </Signal>',
    '    </SP_Points>',
    '  </SegmentProfile>',
    '</G2B_EventPayload>',
  );

  const result = runEngine(content);

  const facts = result.wellFormed ? result.facts : undefined;
  expect(
    facts?.segmentProfileReferences[0]?.timingPointConstraints.map(({ line }) => line),
  ).toEqual([70_004]);
  expect(facts?.segmentProfiles[0]?.timingPoints.map(({ line }) => line)).toEqual([70_013]);
  expect(facts?.segmentProfiles[0]?.signals.map(({ line }) => line)).toEqual([70_014]);
});

test('an engine fault is thrown and the memory of the document is released', async () => {
  const content = await fixture('segment-profile-valid.xml');
  // The validator also accepts an element. The facade passes it the parsed document.
  let validated: XmlDocument | XmlElement | undefined;
  vi.spyOn(XsdValidator.prototype, 'validate').mockImplementation((xml) => {
    validated = xml;
    throw new Error('engine fault');
  });
  const dispose = vi.spyOn(XmlDocument.prototype, 'dispose');

  expect(() => runEngine(content)).toThrow('engine fault');

  expect(validated).toBeInstanceOf(XmlDocument);
  expect(dispose.mock.contexts).toContain(validated);
});
