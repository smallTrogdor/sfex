import type {
  FixtureJourney,
  Journey,
  JourneyProfile,
  OpaqueXmlElement,
  SegmentProfile,
  TimelinePointId,
  TrainCharacteristics,
  TrainConfig,
} from '../domain';
import { projectFixtureToSfera } from './sfera-projection';
import {
  reverseProjectSferaToFixture,
  type ReverseProjectionResult,
} from './sfera-reverse-projection';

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

function minimalFixture(): FixtureJourney {
  return {
    trainConfig: baseTrainConfig(),
    timeline: [
      {
        id: asId('tp-1'),
        kind: 'servicePoint',
        kilometre: [0],
        abbreviation: 'Olten',
        name: 'Olten',
      },
      {
        id: asId('tp-2'),
        kind: 'signal',
        kilometre: [1],
        systemDesignation: 'S-1',
      },
      {
        id: asId('tp-3'),
        kind: 'servicePoint',
        kilometre: [10],
        abbreviation: 'Aarau',
        name: 'Aarau',
      },
    ],
    segments: [],
  };
}

function toJourney(fixture: FixtureJourney): Journey {
  const projection = projectFixtureToSfera(fixture);
  return {
    journeyProfile: projection.journeyProfile,
    segmentProfiles: [...projection.segmentProfiles],
    trainCharacteristics: [...projection.trainCharacteristics],
  };
}

function expectFixture(result: ReverseProjectionResult): FixtureJourney {
  if (result.outcome !== 'fixture') {
    throw new Error(`expected fixture outcome, got ${result.outcome}:${JSON.stringify(result)}`);
  }
  return result.fixture;
}

describe('reverseProjectSferaToFixture', () => {
  it('round-trips a minimal fixture through project → reverseProject', () => {
    const fixture = minimalFixture();
    const result = reverseProjectSferaToFixture(toJourney(fixture));

    const reversed = expectFixture(result);
    expect(reversed.trainConfig.trainIdentification.otn).toEqual(
      fixture.trainConfig.trainIdentification.otn,
    );
    expect(reversed.trainConfig.brakeSeries).toEqual(fixture.trainConfig.brakeSeries);
    expect(reversed.trainConfig.trainLength).toBe(220);
    expect(reversed.trainConfig.trainMaxSpeed).toBe(160);
    expect(reversed.trainConfig.ruId).toBe('1285');
    expect(reversed.timeline.map((point) => point.kind)).toEqual([
      'servicePoint',
      'signal',
      'servicePoint',
    ]);
    const [olten, signal, aarau] = reversed.timeline;
    if (olten.kind !== 'servicePoint' || aarau.kind !== 'servicePoint') {
      throw new Error('expected service-point entries');
    }
    expect(olten.abbreviation).toBe('Olten');
    expect(aarau.abbreviation).toBe('Aarau');
    if (signal.kind !== 'signal') throw new Error('expected signal entry');
    expect(signal.systemDesignation).toBe('S-1');
  });

  it('decodes curve-point NSPs round-tripped from the projector', () => {
    const fixture: FixtureJourney = {
      ...minimalFixture(),
      timeline: [
        { id: asId('tp-1'), kind: 'servicePoint', kilometre: [0], abbreviation: 'Olten' },
        {
          id: asId('tp-2'),
          kind: 'curvePoint',
          kilometre: [1],
          curvePointType: 'begin',
          curveType: 'Horizontal',
          speeds: [{ trainSeries: 'A', speed: 120 }],
        },
        {
          id: asId('tp-3'),
          kind: 'curvePoint',
          kilometre: [2],
          curvePointType: 'end',
        },
        { id: asId('tp-4'), kind: 'servicePoint', kilometre: [10], abbreviation: 'Aarau' },
      ],
    };

    const reversed = expectFixture(reverseProjectSferaToFixture(toJourney(fixture)));
    const curvePoints = reversed.timeline.filter((point) => point.kind === 'curvePoint');
    expect(curvePoints).toHaveLength(2);
    if (curvePoints[0].kind !== 'curvePoint' || curvePoints[1].kind !== 'curvePoint') {
      throw new Error('expected curve points');
    }
    expect(curvePoints[0].curvePointType).toBe('begin');
    expect(curvePoints[0].speeds).toEqual([{ trainSeries: 'A', speed: 120 }]);
    expect(curvePoints[1].curvePointType).toBe('end');
  });

  it('refuses with TCRefNotOnFirstSpr when the TCRef sits on the second SPR', () => {
    const projected = toJourney(minimalFixture());
    const [first, second] = projected.journeyProfile.segmentProfileReferences;
    const journey: Journey = {
      ...projected,
      journeyProfile: {
        ...projected.journeyProfile,
        segmentProfileReferences: [
          { ...first, trainCharacteristicsRefs: [] },
          { ...second, trainCharacteristicsRefs: [...first.trainCharacteristicsRefs] },
        ],
      },
    };

    const result = reverseProjectSferaToFixture(journey);
    expect(result.outcome).toBe('advanced-only');
    if (result.outcome !== 'advanced-only') throw new Error('unreachable');
    expect(result.reason).toBe('TCRefNotOnFirstSpr');
  });

  it('refuses with TCRefNotOnFirstSpr when location != "0"', () => {
    const projected = toJourney(minimalFixture());
    const [first, ...rest] = projected.journeyProfile.segmentProfileReferences;
    const journey: Journey = {
      ...projected,
      journeyProfile: {
        ...projected.journeyProfile,
        segmentProfileReferences: [
          {
            ...first,
            trainCharacteristicsRefs: [{ ...first.trainCharacteristicsRefs[0], location: '500' }],
          },
          ...rest,
        ],
      },
    };

    const result = reverseProjectSferaToFixture(journey);
    expect(result.outcome).toBe('advanced-only');
    if (result.outcome !== 'advanced-only') throw new Error('unreachable');
    expect(result.reason).toBe('TCRefNotOnFirstSpr');
  });

  it('refuses with MultipleTrainCharacteristics when the TC library has two entries', () => {
    const projected = toJourney(minimalFixture());
    const second: TrainCharacteristics = { ...projected.trainCharacteristics[0], id: 'other' };
    const journey: Journey = {
      ...projected,
      trainCharacteristics: [...projected.trainCharacteristics, second],
    };

    const result = reverseProjectSferaToFixture(journey);
    expect(result.outcome).toBe('advanced-only');
    if (result.outcome !== 'advanced-only') throw new Error('unreachable');
    expect(result.reason).toBe('MultipleTrainCharacteristics');
  });

  it('refuses with UnresolvedSpReference when an SPR targets a missing SP id', () => {
    const projected = toJourney(minimalFixture());
    const sprs = projected.journeyProfile.segmentProfileReferences;
    const journey: Journey = {
      ...projected,
      journeyProfile: {
        ...projected.journeyProfile,
        segmentProfileReferences: [{ ...sprs[0], targetId: 'missing-id' }, sprs[1]],
      },
    };

    const result = reverseProjectSferaToFixture(journey);
    expect(result.outcome).toBe('advanced-only');
    if (result.outcome !== 'advanced-only') throw new Error('unreachable');
    expect(result.reason).toBe('UnresolvedSpReference');
    expect(result.offendingId).toBe('missing-id');
  });

  it('refuses with SpWithoutServicePoint when an SP lacks a TAF_TAP_Location identification', () => {
    const projected = toJourney(minimalFixture());
    const sps: SegmentProfile[] = projected.segmentProfiles.map((sp, index) =>
      index === 0 ? { ...sp, opaqueChildren: [] } : sp,
    );
    const journey: Journey = { ...projected, segmentProfiles: sps };

    const result = reverseProjectSferaToFixture(journey);
    expect(result.outcome).toBe('advanced-only');
    if (result.outcome !== 'advanced-only') throw new Error('unreachable');
    expect(result.reason).toBe('SpWithoutServicePoint');
  });

  it('refuses with UnexpectedJpChildren when the JP has AlternativeItinerary', () => {
    const projected = toJourney(minimalFixture());
    const alternative: OpaqueXmlElement = {
      kind: 'element',
      name: 'AlternativeItinerary',
      attributes: [],
      children: [],
    };
    const jp: JourneyProfile = {
      ...projected.journeyProfile,
      opaqueChildren: [alternative],
    };
    const journey: Journey = { ...projected, journeyProfile: jp };

    const result = reverseProjectSferaToFixture(journey);
    expect(result.outcome).toBe('advanced-only');
    if (result.outcome !== 'advanced-only') throw new Error('unreachable');
    expect(result.reason).toBe('UnexpectedJpChildren');
  });

  it('warns when an SP carries unmodelled station-scoped NSPs', () => {
    const projected = toJourney(minimalFixture());
    const firstSp = projected.segmentProfiles[0];
    const spAreas = (firstSp.opaqueChildren ?? []).find(
      (child): child is OpaqueXmlElement => child.kind === 'element' && child.name === 'SP_Areas',
    );
    if (!spAreas) throw new Error('expected SP_Areas in projected SP');
    const tafTap = spAreas.children[0] as OpaqueXmlElement;
    const augmentedTafTap: OpaqueXmlElement = {
      ...tafTap,
      children: [
        ...tafTap.children,
        {
          kind: 'element',
          name: 'TAF_TAP_Location_NSP',
          attributes: [
            { name: 'teltsi_Company', value: '1085' },
            { name: 'NSP_GroupName', value: 'stationSpeed' },
          ],
          children: [],
        },
      ],
    };
    const augmentedSpAreas: OpaqueXmlElement = { ...spAreas, children: [augmentedTafTap] };
    const augmentedSp: SegmentProfile = {
      ...firstSp,
      opaqueChildren: (firstSp.opaqueChildren ?? []).map((child) =>
        child.kind === 'element' && child.name === 'SP_Areas' ? augmentedSpAreas : child,
      ),
    };
    const journey: Journey = {
      ...projected,
      segmentProfiles: projected.segmentProfiles.map((sp, index) =>
        index === 0 ? augmentedSp : sp,
      ),
    };

    const result = reverseProjectSferaToFixture(journey);
    expect(result.outcome).toBe('fixture');
    if (result.outcome !== 'fixture') throw new Error('unreachable');
    expect(result.warnings.some((warning) => warning.kind === 'UnmodelledStationNsp')).toBe(true);
  });
});
