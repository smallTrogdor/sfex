import {
  bracketStationGroupsOf,
  createEmptyFixture,
  deterministicSegmentProfileId,
  deterministicTrainCharacteristicsId,
  levelCrossingGroupsOf,
  splitTimelineByServicePoint,
  type BracketStationSegment,
  type CurvePointEntry,
  type FixtureJourney,
  type KilometreReferenceEntry,
  type ServicePointEntry,
  type SignalEntry,
  type TimelinePoint,
  type TimelinePointId,
  type TrainConfig,
} from './fixture';

const id = (value: string) => value as TimelinePointId;

function servicePoint(
  idValue: string,
  fields: Partial<Omit<ServicePointEntry, 'kind' | 'id'>> = {},
): ServicePointEntry {
  return { id: id(idValue), kind: 'servicePoint', kilometre: [], ...fields };
}

function signalPoint(
  idValue: string,
  fields: Partial<Omit<SignalEntry, 'kind' | 'id'>> = {},
): SignalEntry {
  return { id: id(idValue), kind: 'signal', kilometre: [], ...fields };
}

function curvePoint(
  idValue: string,
  curvePointType: CurvePointEntry['curvePointType'],
  fields: Partial<Omit<CurvePointEntry, 'kind' | 'id' | 'curvePointType'>> = {},
): CurvePointEntry {
  return {
    id: id(idValue),
    kind: 'curvePoint',
    kilometre: [],
    curvePointType,
    ...fields,
  };
}

function kilometreReference(
  idValue: string,
  fields: Partial<Omit<KilometreReferenceEntry, 'kind' | 'id'>> = {},
): KilometreReferenceEntry {
  return { id: id(idValue), kind: 'kilometreReference', kilometre: [], ...fields };
}

function bracketStation(startPointId: string, endPointId: string): BracketStationSegment {
  return {
    kind: 'bracketStation',
    startPointId: id(startPointId),
    endPointId: id(endPointId),
  };
}

describe('createEmptyFixture', () => {
  it('returns a minimal fixture with default versions and empty collections', () => {
    expect(createEmptyFixture()).toEqual<FixtureJourney>({
      trainConfig: {
        trainIdentification: {
          otn: { company: '', operationalTrainNumber: '', startDate: '' },
        },
        brakeSeries: { trainSeries: '', brakedWeightPercentage: 0 },
        availableBrakeSeries: [],
        versions: {
          segmentProfile: { major: 3, minor: 0 },
          trainCharacteristics: { major: 1, minor: 0 },
        },
      },
      timeline: [],
      segments: [],
    });
  });

  it('creates independent fixtures so mutations never leak', () => {
    const first = createEmptyFixture();
    const second = createEmptyFixture();
    first.timeline.push(servicePoint('sp-1'));
    first.segments.push(bracketStation('sp-1', 'sp-1'));
    first.trainConfig.availableBrakeSeries.push({
      trainSeries: 'A',
      brakedWeightPercentage: 100,
    });
    expect(second.timeline).toEqual([]);
    expect(second.segments).toEqual([]);
    expect(second.trainConfig.availableBrakeSeries).toEqual([]);
    expect(first.trainConfig).not.toBe(second.trainConfig);
  });
});

describe('splitTimelineByServicePoint', () => {
  it('groups intermediates under the preceding service point', () => {
    const sp1 = servicePoint('sp-olten', { abbreviation: 'Olten' });
    const sig = signalPoint('sig-1');
    const km = kilometreReference('km-1');
    const sp2 = servicePoint('sp-aarau', { abbreviation: 'Aarau' });
    const timeline: TimelinePoint[] = [sp1, sig, km, sp2];

    expect(splitTimelineByServicePoint(timeline)).toEqual([
      { servicePoint: sp1, intermediates: [sig, km] },
      { servicePoint: sp2, intermediates: [] },
    ]);
  });

  it('returns a leading group with servicePoint: null when intermediates come first', () => {
    const leadingSignal = signalPoint('sig-leading');
    const leadingCurveBegin = curvePoint('curve-leading-begin', 'begin');
    const firstSp = servicePoint('sp-olten', { abbreviation: 'Olten' });
    const intermediateSignal = signalPoint('sig-after-olten');
    const timeline: TimelinePoint[] = [
      leadingSignal,
      leadingCurveBegin,
      firstSp,
      intermediateSignal,
    ];

    const groups = splitTimelineByServicePoint(timeline);

    expect(groups).toEqual([
      { servicePoint: null, intermediates: [leadingSignal, leadingCurveBegin] },
      { servicePoint: firstSp, intermediates: [intermediateSignal] },
    ]);
    expect(groups[0].servicePoint).toBeNull();
  });

  it('is total on empty timelines', () => {
    expect(splitTimelineByServicePoint([])).toEqual([]);
  });
});

describe('bracketStationGroupsOf', () => {
  it('collects every service point between the segment endpoints in order', () => {
    const olten = servicePoint('sp-olten', { abbreviation: 'Olten' });
    const sigBetween = signalPoint('sig-between');
    const aarau = servicePoint('sp-aarau', { abbreviation: 'Aarau' });
    const lenzburg = servicePoint('sp-lenzburg', { abbreviation: 'Lenzburg' });
    const timeline: TimelinePoint[] = [olten, sigBetween, aarau, lenzburg];
    const segments = [bracketStation('sp-olten', 'sp-lenzburg')];

    expect(bracketStationGroupsOf(timeline, segments)).toEqual([
      { segmentIndex: 0, servicePoints: [olten, aarau, lenzburg] },
    ]);
  });

  it('ignores non-bracket segments and tolerates reversed endpoint order', () => {
    const olten = servicePoint('sp-olten', { abbreviation: 'Olten' });
    const aarau = servicePoint('sp-aarau', { abbreviation: 'Aarau' });
    const timeline: TimelinePoint[] = [olten, aarau];
    const segments = [
      {
        kind: 'additionalSpeedRestriction' as const,
        startPointId: id('sp-olten'),
        endPointId: id('sp-aarau'),
        speed: 40,
      },
      bracketStation('sp-aarau', 'sp-olten'),
    ];

    expect(bracketStationGroupsOf(timeline, segments)).toEqual([
      { segmentIndex: 1, servicePoints: [olten, aarau] },
    ]);
  });
});

describe('levelCrossingGroupsOf', () => {
  it('returns an empty list because LevelCrossing is out of scope for the MVP', () => {
    const timeline: TimelinePoint[] = [
      servicePoint('sp-olten', { abbreviation: 'Olten' }),
      signalPoint('sig-1'),
    ];
    expect(levelCrossingGroupsOf(timeline)).toEqual([]);
  });
});

describe('deterministicSegmentProfileId', () => {
  // The 1513_OL_ZUE reference fixture names its SPs after the station each
  // SP contains, e.g. 1513_1_Olten through to 1513_20_Zürich_HB.
  const trainConfig: Pick<TrainConfig, 'trainIdentification'> = {
    trainIdentification: {
      otn: { company: '1085', operationalTrainNumber: '1513', startDate: '2024-01-01' },
    },
  };

  it('matches the 1513_<index>_<abbreviation> shape of the reference fixture', () => {
    const olten = servicePoint('sp-olten', { abbreviation: 'Olten' });
    const aarau = servicePoint('sp-aarau', { abbreviation: 'Aarau' });
    const zurichHb = servicePoint('sp-zurich-hb', { abbreviation: 'Zürich_HB' });

    expect(deterministicSegmentProfileId(trainConfig as TrainConfig, olten, 1)).toBe(
      '1513_1_Olten',
    );
    expect(deterministicSegmentProfileId(trainConfig as TrainConfig, aarau, 2)).toBe(
      '1513_2_Aarau',
    );
    expect(deterministicSegmentProfileId(trainConfig as TrainConfig, zurichHb, 20)).toBe(
      '1513_20_Zürich_HB',
    );
  });

  it('falls back to a trailing underscore when a service point has no abbreviation', () => {
    const anonymous = servicePoint('sp-anon');
    expect(deterministicSegmentProfileId(trainConfig as TrainConfig, anonymous, 7)).toBe('1513_7_');
  });
});

describe('deterministicTrainCharacteristicsId', () => {
  it('matches the 1513_1 shape of the reference fixture', () => {
    const trainConfig: Pick<TrainConfig, 'trainIdentification'> = {
      trainIdentification: {
        otn: { company: '1085', operationalTrainNumber: '1513', startDate: '2024-01-01' },
      },
    };
    expect(deterministicTrainCharacteristicsId(trainConfig as TrainConfig)).toBe('1513_1');
  });
});
