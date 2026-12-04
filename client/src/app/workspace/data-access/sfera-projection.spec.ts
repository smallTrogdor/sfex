import type {
  FixtureJourney,
  JourneyProfile,
  OpaqueXmlElement,
  OpaqueXmlNode,
  TimelinePointId,
  TrainConfig,
} from '../domain';
import { ProjectionError, projectFixtureToSfera } from './sfera-projection';
import { serializeJourneyProfile, serializeSegmentProfile } from './sfera-xml';

const asId = (value: string) => value as TimelinePointId;

function baseTrainConfig(): TrainConfig {
  return {
    trainIdentification: {
      otn: { company: '1085', operationalTrainNumber: '1513', startDate: '2024-01-01' },
    },
    brakeSeries: { trainSeries: 'A', brakedWeightPercentage: 100 },
    availableBrakeSeries: [],
    trainLength: 220,
    trainMaxSpeed: 160,
    ruId: '1285',
    versions: {
      segmentProfile: { major: 3, minor: 0 },
      trainCharacteristics: { major: 1, minor: 0 },
    },
  };
}

function twoServicePointFixture(): FixtureJourney {
  return {
    trainConfig: baseTrainConfig(),
    timeline: [
      { id: asId('tp-1'), kind: 'servicePoint', kilometre: [0], abbreviation: 'Olten' },
      { id: asId('tp-2'), kind: 'servicePoint', kilometre: [10], abbreviation: 'Aarau' },
    ],
    segments: [],
  };
}

function findAllElements(nodes: readonly OpaqueXmlNode[], name: string): OpaqueXmlElement[] {
  return nodes.filter(
    (child): child is OpaqueXmlElement => child.kind === 'element' && child.name === name,
  );
}

function spprOpaqueChildren(jp: JourneyProfile, index: number): OpaqueXmlElement[] {
  const spr = jp.segmentProfileReferences[index];
  return findAllElements(spr.opaqueChildren ?? [], 'TemporaryConstraints').concat(
    findAllElements(spr.opaqueChildren ?? [], 'JP_ContextInformation'),
  );
}

describe('projectFixtureToSfera', () => {
  it('projects a two-service-point journey into deterministic SFERA', () => {
    const fixture = twoServicePointFixture();
    const projection = projectFixtureToSfera(fixture);

    expect(projection.segmentProfiles).toHaveLength(2);
    expect(projection.segmentProfiles[0].id).toBe('1513_1_Olten');
    expect(projection.segmentProfiles[1].id).toBe('1513_2_Aarau');
    expect(projection.trainCharacteristics).toHaveLength(1);
    expect(projection.trainCharacteristics[0].id).toBe('1513_1');

    const jp = projection.journeyProfile;
    expect(jp.segmentProfileReferences).toHaveLength(2);
    expect(jp.segmentProfileReferences[0].targetId).toBe('1513_1_Olten');
    expect(jp.segmentProfileReferences[0].trainCharacteristicsRefs).toEqual([
      { targetId: '1513_1', majorVersion: '1', minorVersion: '0', location: '0' },
    ]);
    expect(jp.segmentProfileReferences[1].trainCharacteristicsRefs).toEqual([]);
  });

  it('serialises to byte-identical SFERA for the same fixture', () => {
    const fixture = twoServicePointFixture();
    const first = projectFixtureToSfera(fixture);
    const second = projectFixtureToSfera(twoServicePointFixture());

    expect(serializeJourneyProfile(first.journeyProfile)).toBe(
      serializeJourneyProfile(second.journeyProfile),
    );
    for (let index = 0; index < first.segmentProfiles.length; index += 1) {
      expect(serializeSegmentProfile(first.segmentProfiles[index])).toBe(
        serializeSegmentProfile(second.segmentProfiles[index]),
      );
    }
  });

  it('attaches intermediate points to the preceding service point', () => {
    const fixture: FixtureJourney = {
      trainConfig: baseTrainConfig(),
      timeline: [
        { id: asId('tp-1'), kind: 'servicePoint', kilometre: [0], abbreviation: 'Olten' },
        {
          id: asId('tp-2'),
          kind: 'signal',
          kilometre: [1],
          systemDesignation: 'S-1',
        },
        { id: asId('tp-3'), kind: 'balise', kilometre: [2], number: 42 },
        {
          id: asId('tp-4'),
          kind: 'curvePoint',
          kilometre: [3],
          curvePointType: 'begin',
          curveType: 'Horizontal',
          speeds: [{ trainSeries: 'A', speed: 120 }],
        },
        {
          id: asId('tp-5'),
          kind: 'curvePoint',
          kilometre: [4],
          curvePointType: 'end',
        },
        {
          id: asId('tp-6'),
          kind: 'kilometreReference',
          kilometre: [4],
          value: 50000,
        },
        { id: asId('tp-7'), kind: 'servicePoint', kilometre: [10], abbreviation: 'Aarau' },
      ],
      segments: [],
    };

    const projection = projectFixtureToSfera(fixture);
    const first = projection.segmentProfiles[0];
    expect(first.opaqueChildren).toBeDefined();

    const spPoints = findAllElements(first.opaqueChildren ?? [], 'SP_Points')[0];
    expect(spPoints).toBeDefined();
    const pointNames = spPoints.children
      .filter((child): child is OpaqueXmlElement => child.kind === 'element')
      .map((child) => child.name);
    expect(pointNames).toEqual([
      'Signal',
      'Balise',
      'NetworkSpecificPoint',
      'NetworkSpecificPoint',
    ]);

    const curveBegin = spPoints.children.filter(
      (child): child is OpaqueXmlElement =>
        child.kind === 'element' && child.name === 'NetworkSpecificPoint',
    )[0];
    const groupName = curveBegin.attributes.find((attribute) => attribute.name === 'NSP_GroupName');
    expect(groupName?.value).toBe('curvePoint');

    const contextInformation = findAllElements(
      first.opaqueChildren ?? [],
      'SP_ContextInformation',
    )[0];
    expect(contextInformation).toBeDefined();
    expect(contextInformation.children).toHaveLength(1);
    const kmReference = contextInformation.children[0] as OpaqueXmlElement;
    expect(kmReference.name).toBe('KilometreReferencePoint');
    expect(kmReference.attributes.find((attribute) => attribute.name === 'value')?.value).toBe(
      '50000',
    );

    const spAreas = findAllElements(first.opaqueChildren ?? [], 'SP_Areas')[0];
    expect(spAreas).toBeDefined();
    const identification = (spAreas.children[0] as OpaqueXmlElement)
      .children[0] as OpaqueXmlElement;
    expect(identification.name).toBe('TAF_TAP_LocationIdent');
    expect(
      identification.attributes.find((attribute) => attribute.name === 'abbreviation')?.value,
    ).toBe('Olten');
  });

  it('refuses to project leading intermediate points before any service point', () => {
    const fixture: FixtureJourney = {
      trainConfig: baseTrainConfig(),
      timeline: [
        { id: asId('tp-1'), kind: 'signal', kilometre: [0] },
        { id: asId('tp-2'), kind: 'servicePoint', kilometre: [1], abbreviation: 'Olten' },
      ],
      segments: [],
    };

    expect(() => projectFixtureToSfera(fixture)).toThrow(ProjectionError);
  });

  it('projects an ASR that fits inside one service point with startEndQualifier="startEnd"', () => {
    const fixture: FixtureJourney = {
      trainConfig: baseTrainConfig(),
      timeline: [
        { id: asId('tp-1'), kind: 'servicePoint', kilometre: [0], abbreviation: 'Olten' },
        { id: asId('tp-2'), kind: 'signal', kilometre: [1], systemDesignation: 'S-1' },
        { id: asId('tp-3'), kind: 'signal', kilometre: [2], systemDesignation: 'S-2' },
        { id: asId('tp-4'), kind: 'servicePoint', kilometre: [10], abbreviation: 'Aarau' },
      ],
      segments: [
        {
          kind: 'additionalSpeedRestriction',
          startPointId: asId('tp-2'),
          endPointId: asId('tp-3'),
          speed: 40,
          reason: 'maintenance',
        },
      ],
    };

    const projection = projectFixtureToSfera(fixture);
    const [first, second] = projection.journeyProfile.segmentProfileReferences;
    const firstAsr = findAllElements(first.opaqueChildren ?? [], 'TemporaryConstraints');
    const secondAsr = findAllElements(second.opaqueChildren ?? [], 'TemporaryConstraints');

    expect(firstAsr).toHaveLength(1);
    expect(secondAsr).toHaveLength(0);
    expect(
      firstAsr[0].attributes.find((attribute) => attribute.name === 'startEndQualifier')?.value,
    ).toBe('startEnd');
    expect(firstAsr[0].attributes.find((attribute) => attribute.name === 'speed')?.value).toBe(
      '40',
    );
  });

  it('projects an ASR that spans two service points onto both SPRs', () => {
    const fixture: FixtureJourney = {
      trainConfig: baseTrainConfig(),
      timeline: [
        { id: asId('tp-1'), kind: 'servicePoint', kilometre: [0], abbreviation: 'Olten' },
        { id: asId('tp-2'), kind: 'signal', kilometre: [1] },
        { id: asId('tp-3'), kind: 'servicePoint', kilometre: [10], abbreviation: 'Aarau' },
        { id: asId('tp-4'), kind: 'signal', kilometre: [12] },
      ],
      segments: [
        {
          kind: 'additionalSpeedRestriction',
          startPointId: asId('tp-2'),
          endPointId: asId('tp-4'),
          speed: 60,
        },
      ],
    };

    const projection = projectFixtureToSfera(fixture);
    const sprs = projection.journeyProfile.segmentProfileReferences;
    const asrs = sprs.map((spr) =>
      findAllElements(spr.opaqueChildren ?? [], 'TemporaryConstraints'),
    );

    expect(asrs[0]).toHaveLength(1);
    expect(asrs[1]).toHaveLength(1);
    expect(
      asrs[0][0].attributes.find((attribute) => attribute.name === 'startEndQualifier')?.value,
    ).toBe('start');
    expect(
      asrs[1][0].attributes.find((attribute) => attribute.name === 'startEndQualifier')?.value,
    ).toBe('end');
  });

  it('projects a BracketStation segment into a JP_ContextInformation block on covered SPRs', () => {
    const fixture: FixtureJourney = {
      trainConfig: baseTrainConfig(),
      timeline: [
        { id: asId('tp-1'), kind: 'servicePoint', kilometre: [0], abbreviation: 'Olten' },
        { id: asId('tp-2'), kind: 'servicePoint', kilometre: [10], abbreviation: 'Aarau' },
        { id: asId('tp-3'), kind: 'servicePoint', kilometre: [20], abbreviation: 'Lenzburg' },
      ],
      segments: [
        {
          kind: 'bracketStation',
          startPointId: asId('tp-1'),
          endPointId: asId('tp-3'),
        },
      ],
    };

    const projection = projectFixtureToSfera(fixture);
    const bracketCounts = projection.journeyProfile.segmentProfileReferences.map(
      (spr) => findAllElements(spr.opaqueChildren ?? [], 'JP_ContextInformation').length,
    );

    expect(bracketCounts).toEqual([1, 1, 1]);
    const bracket = spprOpaqueChildren(projection.journeyProfile, 0).find(
      (child) => child.name === 'JP_ContextInformation',
    );
    const bracketPayload = bracket?.children[0] as OpaqueXmlElement;
    expect(bracketPayload.name).toBe('BracketStation');
    expect(
      bracketPayload.attributes.find((attribute) => attribute.name === 'startSpr')?.value,
    ).toBe('0');
    expect(bracketPayload.attributes.find((attribute) => attribute.name === 'endSpr')?.value).toBe(
      '2',
    );
  });
});
