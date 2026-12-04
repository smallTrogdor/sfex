import { describe, expect, it } from 'vitest';
import { lint } from 'sfex-lint';
import { createEmptyFixture, type FixtureJourney, type TimelinePointId } from '../domain';
import { projectFixtureToSfera } from './sfera-projection';
import { reverseProjectSferaToFixture } from './sfera-reverse-projection';
import {
  serializeJourneyProfile,
  serializeSegmentProfile,
  serializeTrainCharacteristics,
} from './sfera-xml';

function authoredJourney(): FixtureJourney {
  const fixture = createEmptyFixture();
  fixture.trainConfig.infrastructureManagerId = '1285';
  fixture.trainConfig.ruId = '1285';
  fixture.trainConfig.trainIdentification.otn = {
    company: '1285',
    operationalTrainNumber: '1513',
    startDate: '2025-05-17',
  };
  fixture.trainConfig.brakeSeries = { trainSeries: 'R', brakedWeightPercentage: 125 };
  fixture.timeline = [
    {
      id: 'tp-1' as TimelinePointId,
      kind: 'servicePoint',
      name: 'Mellingen',
      abbreviation: 'GMT',
      localPositionMeters: 0,
      segmentLengthMeters: 600,
      kilometre: [],
    },
    {
      id: 'tp-2' as TimelinePointId,
      kind: 'kilometreReference',
      owningServicePointId: 'tp-1' as TimelinePointId,
      localPositionMeters: 200,
      kilometre: [22],
      value: 22,
    },
  ];
  return fixture;
}

async function diagnostics(fixture: FixtureJourney) {
  const projected = projectFixtureToSfera(fixture);
  const contents = [
    serializeJourneyProfile(projected.journeyProfile),
    ...projected.segmentProfiles.map(serializeSegmentProfile),
    ...projected.trainCharacteristics.map(serializeTrainCharacteristics),
  ];
  return lint(
    contents.map((content, index) => ({
      key: `${index}.xml`,
      content: new TextEncoder().encode(content),
    })),
  );
}

describe('timeline export safety', () => {
  it('validates complete projected JP, SP and TC documents against the bundled XSD', async () => {
    expect(await diagnostics(authoredJourney())).toEqual([]);
  });

  it('never derives segment length or local distance from decreasing railway kilometres', () => {
    const fixture = authoredJourney();
    fixture.timeline[0].kilometre = [22.8];
    const projected = projectFixtureToSfera(fixture);
    expect(projected.segmentProfiles[0].lengthMeters).toBe(600);
    const xml = serializeSegmentProfile(projected.segmentProfiles[0]);
    expect(xml).toContain('location="200"');
    expect(xml).toContain('<KM_Reference kmRef="22"/>');
    expect(xml).not.toContain('location="22"');
  });

  it('preserves multiple kilometre references at the same local position', async () => {
    const fixture = authoredJourney();
    fixture.timeline.push({
      kind: 'kilometreReference',
      id: 'tp-3' as TimelinePointId,
      localPositionMeters: 200,
      kilometre: [22.1],
      value: 22.1,
    });
    expect(await diagnostics(fixture)).toEqual([]);
    const xml = serializeSegmentProfile(projectFixtureToSfera(fixture).segmentProfiles[0]);
    expect(xml.match(/<KilometreReferencePoint /g)).toHaveLength(2);
    expect(xml).toContain('kmRef="22.1"');
  });

  it('serializes a preserved SP zone before train-characteristics references', async () => {
    const projected = projectFixtureToSfera(authoredJourney());
    const reference = projected.journeyProfile.segmentProfileReferences[0];
    const xml = serializeJourneyProfile(projected.journeyProfile);
    expect(xml.indexOf('<SP_Zone>')).toBeLessThan(xml.indexOf('<TrainCharacteristicsRef'));
    reference.opaqueChildren = [];
    const missingZone = serializeJourneyProfile(projected.journeyProfile);
    expect(
      (await lint([{ key: 'JP.xml', content: new TextEncoder().encode(missingZone) }])).length,
    ).toBeGreaterThan(0);
  });

  it('requires an explicit zone rather than borrowing the train company', () => {
    const fixture = authoredJourney();
    delete fixture.trainConfig.infrastructureManagerId;
    expect(() => projectFixtureToSfera(fixture)).toThrow('infrastructure manager');
  });

  it('rejects positions outside the explicit segment length', () => {
    const fixture = authoredJourney();
    fixture.timeline[1].localPositionMeters = 601;
    expect(() => projectFixtureToSfera(fixture)).toThrow('within the owning segment');
  });

  it('allows a source-preserving imported journey to switch to Fixture', () => {
    const projected = projectFixtureToSfera(authoredJourney());
    expect(
      reverseProjectSferaToFixture({
        journeyProfile: projected.journeyProfile,
        segmentProfiles: [...projected.segmentProfiles],
        trainCharacteristics: [...projected.trainCharacteristics],
      }).outcome,
    ).toBe('fixture');
  });
});
