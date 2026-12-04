import {
  classifySferaXml,
  parseJourneyProfile,
  parseSegmentProfile,
  parseTrainCharacteristics,
  serializeJourneyProfile,
  serializeSegmentProfile,
  serializeTrainCharacteristics,
  SferaXmlParseError,
} from './sfera-xml';

const segmentProfileXml = `<?xml version="1.0" encoding="UTF-8"?>
<SegmentProfile SP_ID="sp-1" SP_VersionMajor="01" SP_VersionMinor="002" SP_Name="Bern — Thun" SP_Length="31000" datePublished="2026-01-15T00:00:00Z">
  <SP_Zone>
    <StartLocation km="0"/>
  </SP_Zone>
  <SP_Points>
    <SP_Point id="p-1"/>
  </SP_Points>
</SegmentProfile>
`;

const trainCharacteristicsXml = `<?xml version="1.0" encoding="UTF-8"?>
<TrainCharacteristics TC_ID="tc-1" TC_VersionMajor="01" TC_VersionMinor="001" datePublished="2026-01-15T00:00:00Z">
  <TC_RU_ID RU_Code="1085"/>
  <TC_Features>
    <TractionForceCurve id="tfc-1"/>
  </TC_Features>
</TrainCharacteristics>
`;

const journeyProfileXml = `<?xml version="1.0" encoding="UTF-8"?>
<JourneyProfile JP_Status="Published" JP_Version="3">
  <TrainIdentification>
    <OperationalTrainNumber otn="IC61"/>
  </TrainIdentification>
  <SegmentProfileReference SP_ID="sp-1" SP_VersionMajor="01" SP_VersionMinor="002" SP_Direction="nominal">
    <SP_Zone>
      <StartLocation km="0"/>
    </SP_Zone>
    <TrainCharacteristicsRef TC_ID="tc-1" TC_VersionMajor="01" TC_VersionMinor="001" location="12.345" trainLength="200">
      <TC_RU_ID RU_Code="1085"/>
    </TrainCharacteristicsRef>
  </SegmentProfileReference>
  <SegmentProfileReference SP_ID="sp-2" SP_VersionMajor="01">
    <SP_Zone>
      <StartLocation km="5"/>
    </SP_Zone>
  </SegmentProfileReference>
  <General_JP_Information>
    <ChangeReason>Timetable update</ChangeReason>
  </General_JP_Information>
</JourneyProfile>
`;

describe('SFERA XML adapter: SegmentProfile', () => {
  it('parses attributes into the modelled fields', () => {
    const sp = parseSegmentProfile(segmentProfileXml);
    expect(sp.id).toBe('sp-1');
    expect(sp.majorVersion).toBe('01');
    expect(sp.minorVersion).toBe('002');
    expect(sp.name).toBe('Bern — Thun');
    expect(sp.lengthMeters).toBe(31000);
    expect(sp.datePublished).toBe('2026-01-15T00:00:00Z');
    expect(sp.opaqueChildren?.length).toBe(2);
    expect(sp.opaqueChildren?.[0]).toMatchObject({ name: 'SP_Zone' });
    expect(sp.opaqueChildren?.[1]).toMatchObject({ name: 'SP_Points' });
  });

  it('round-trips through parse → serialize → parse to the same domain shape', () => {
    const first = parseSegmentProfile(segmentProfileXml);
    const serialized = serializeSegmentProfile(first);
    const second = parseSegmentProfile(serialized);
    expect(second).toEqual(first);
  });

  it('rejects an unexpected root element', () => {
    expect(() => parseSegmentProfile(trainCharacteristicsXml)).toThrow(SferaXmlParseError);
  });

  it('reports a SferaXmlParseError on malformed input', () => {
    expect(() => parseSegmentProfile('<bad')).toThrow(SferaXmlParseError);
  });
});

describe('SFERA XML adapter: TrainCharacteristics', () => {
  it('keeps TC_Features opaque across the round trip', () => {
    const first = parseTrainCharacteristics(trainCharacteristicsXml);
    expect(first.id).toBe('tc-1');
    const serialized = serializeTrainCharacteristics(first);
    expect(serialized).toContain('<TC_Features>');
    expect(serialized).toContain('<TractionForceCurve id="tfc-1"/>');
    const second = parseTrainCharacteristics(serialized);
    expect(second).toEqual(first);
  });
});

describe('SFERA XML adapter: JourneyProfile', () => {
  it('parses references and preserves child ordering of opaque payload', () => {
    const jp = parseJourneyProfile(journeyProfileXml);
    expect(jp.status).toBe('Published');
    expect(jp.version).toBe('3');
    expect(jp.trainIdentification?.name).toBe('TrainIdentification');
    expect(jp.segmentProfileReferences).toHaveLength(2);
    expect(jp.segmentProfileReferences[0].targetId).toBe('sp-1');
    expect(jp.segmentProfileReferences[0].direction).toBe('nominal');
    expect(jp.segmentProfileReferences[0].trainCharacteristicsRefs).toEqual([
      {
        targetId: 'tc-1',
        majorVersion: '01',
        minorVersion: '001',
        location: '12.345',
        trainLength: 200,
        trainWeight: undefined,
        trainMaxSpeed: undefined,
        opaqueAttributes: undefined,
        opaqueChildren: [
          {
            kind: 'element',
            name: 'TC_RU_ID',
            attributes: [{ name: 'RU_Code', value: '1085' }],
            children: [],
          },
        ],
      },
    ]);
    expect(
      jp.opaqueChildren?.some(
        (child) => child.kind === 'element' && child.name === 'General_JP_Information',
      ),
    ).toBe(true);
  });

  it('round-trips a JourneyProfile without dropping child elements', () => {
    const first = parseJourneyProfile(journeyProfileXml);
    const serialized = serializeJourneyProfile(first);
    const second = parseJourneyProfile(serialized);
    expect(second).toEqual(first);
  });

  it('places TrainIdentification before SegmentProfileReference on serialisation', () => {
    const jp = parseJourneyProfile(journeyProfileXml);
    const serialized = serializeJourneyProfile(jp);
    const trainIdx = serialized.indexOf('<TrainIdentification');
    const sprIdx = serialized.indexOf('<SegmentProfileReference');
    expect(trainIdx).toBeGreaterThan(-1);
    expect(sprIdx).toBeGreaterThan(trainIdx);
  });
});

describe('classifySferaXml', () => {
  it('returns the root element name of each SFERA message type', () => {
    expect(classifySferaXml(segmentProfileXml)).toBe('SegmentProfile');
    expect(classifySferaXml(trainCharacteristicsXml)).toBe('TrainCharacteristics');
    expect(classifySferaXml(journeyProfileXml)).toBe('JourneyProfile');
  });

  it('rejects an unknown root element', () => {
    expect(() => classifySferaXml('<?xml version="1.0"?><Other/>')).toThrow(SferaXmlParseError);
  });
});
