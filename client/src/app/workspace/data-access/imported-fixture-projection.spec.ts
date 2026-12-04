import { describe, expect, it } from 'vitest';
import type { Journey, OpaqueXmlElement, OpaqueXmlNode } from '../domain';
import { reverseProjectSferaToFixture } from './sfera-reverse-projection';
import { projectFixtureToSfera } from './sfera-projection';

const element = (
  name: string,
  attributes: Record<string, string> = {},
  children: OpaqueXmlNode[] = [],
): OpaqueXmlElement => ({
  kind: 'element',
  name,
  attributes: Object.entries(attributes).map(([name, value]) => ({ name, value })),
  children,
});
const text = (name: string, value: string) => element(name, {}, [{ kind: 'text', value }]);
const identity = () => [
  text('teltsi_CountryCodeISO', 'CH'),
  text('teltsi_LocationPrimaryCode', '2131'),
];
function importedJourney(): Journey {
  return {
    journeyProfile: {
      status: 'Valid',
      version: '5',
      opaqueChildren: [element('General_JP_Information', {}, [element('KeepMe')])],
      segmentProfileReferences: [
        {
          targetId: 'original-sp',
          majorVersion: '3',
          minorVersion: '7',
          direction: 'Nominal',
          trainCharacteristicsRefs: [{ targetId: 'original-tc', location: '0' }],
          opaqueChildren: [
            element('SP_Zone', {}, [text('IM_ID', '1285')]),
            element('TimingPointConstraints', { TP_latestArrivalTime: '2025-05-17T06:57:00Z' }),
          ],
        },
      ],
    },
    segmentProfiles: [
      {
        id: 'original-sp',
        majorVersion: '3',
        minorVersion: '7',
        lengthMeters: 600,
        opaqueAttributes: [{ name: 'SP_Status', value: 'Valid' }],
        opaqueChildren: [
          element('SP_Zone', {}, [text('IM_ID', '1285')]),
          element('SP_Points', {}, [
            element('TimingPoint', { TP_ID: 'Mellingen', location: '0' }, [
              element('TAF_TAP_LocationReference', {}, identity()),
            ]),
            element('Signal', {}, [
              element('Signal_ID', { location: '100', signal_ID_Physical: 'S1' }),
            ]),
            element('UnmodelledPoint', { preserve: 'yes' }),
          ]),
          element('SP_Areas', {}, [
            element('TAF_TAP_Location', { TAF_TAP_location_abbreviation: 'GMT' }, [
              element('TAF_TAP_LocationIdent', {}, [
                ...identity(),
                text('teltsi_PrimaryLocationName', 'Mellingen'),
              ]),
              element('TAF_TAP_Location_NSP', {}, [text('NSP_GroupName', 'newLineSpeed')]),
            ]),
          ]),
          element('SP_ContextInformation', {}, [
            element('KilometreReferencePoint', { location: '0' }, [
              element('KM_Reference', { kmRef: '22.8', name: 'retained' }),
            ]),
            element('KilometreReferencePoint', { location: '200' }, [
              element('KM_Reference', { kmRef: '22.0' }),
            ]),
            element('OtherContext', { keep: 'this too' }),
          ]),
        ],
      },
    ],
    trainCharacteristics: [
      {
        id: 'original-tc',
        majorVersion: '1',
        minorVersion: '2',
        opaqueChildren: [
          text('TC_RU_ID', '1285'),
          element('TC_Features', { trainCategoryCode: 'R', brakedWeightPercentage: '125' }),
        ],
      },
    ],
  };
}
function convert(journey: ReturnType<typeof projectFixtureToSfera> = importedJourney()) {
  const result = reverseProjectSferaToFixture({
    ...journey,
    segmentProfiles: [...journey.segmentProfiles],
    trainCharacteristics: [...journey.trainCharacteristics],
  });
  expect(result.outcome).toBe('fixture');
  if (result.outcome !== 'fixture') throw new Error(result.reason);
  return result.fixture;
}

describe('source-preserving imported fixture projection', () => {
  it('saves, reloads, edits and deletes imported range segments without losing unrelated source content', () => {
    const journey = importedJourney();
    const second = structuredClone(journey.segmentProfiles[0]);
    second.id = 'second-sp';
    journey.segmentProfiles.push(second);
    journey.journeyProfile.segmentProfileReferences.push({
      targetId: 'second-sp',
      trainCharacteristicsRefs: [],
    });
    const fixture = convert(journey);
    const stations = fixture.timeline.filter((point) => point.kind === 'servicePoint');
    fixture.segments.push(
      {
        kind: 'additionalSpeedRestriction',
        startPointId: stations[0].id,
        endPointId: stations[1].id,
        speed: 40,
        reason: 'maintenance',
      },
      { kind: 'bracketStation', startPointId: stations[0].id, endPointId: stations[1].id },
    );
    const saved = projectFixtureToSfera(fixture);
    expect(saved.segmentProfiles).toEqual(journey.segmentProfiles);
    expect(saved.journeyProfile.opaqueChildren).toEqual(journey.journeyProfile.opaqueChildren);
    expect(saved.journeyProfile.segmentProfileReferences[0].opaqueChildren).toContainEqual(
      journey.journeyProfile.segmentProfileReferences[0].opaqueChildren![1],
    );
    const reloaded = convert(saved);
    expect(reloaded.segments).toHaveLength(2);
    expect(reloaded.segments[0]).toMatchObject({
      kind: 'additionalSpeedRestriction',
      speed: 40,
      reason: 'maintenance',
    });
    const restriction = reloaded.segments[0];
    if (restriction.kind !== 'additionalSpeedRestriction') throw new Error('Expected ASR');
    reloaded.segments[0] = { ...restriction, speed: 60 };
    const edited = convert(projectFixtureToSfera(reloaded));
    expect(edited.segments[0]).toMatchObject({ speed: 60 });
    edited.segments = [];
    const deleted = projectFixtureToSfera(edited);
    expect(deleted).toEqual(journey);
  });
  it('switches to Fixture and round-trips the complete original journey without regenerating identities', () => {
    const journey = importedJourney();
    const fixture = convert(journey);
    expect(projectFixtureToSfera(fixture)).toEqual(journey);
    expect(fixture.trainConfig.versions.segmentProfile).toEqual({ major: 3, minor: 7 });
    expect(fixture.trainConfig.versions.trainCharacteristics).toEqual({ major: 1, minor: 2 });
  });

  it('composes railway km at the service point and interleaves remaining objects by local metres', () => {
    const fixture = convert();
    expect(fixture.timeline.map((point) => point.kind)).toEqual([
      'servicePoint',
      'signal',
      'kilometreReference',
    ]);
    expect(fixture.timeline.map((point) => point.localPositionMeters)).toEqual([0, 100, 200]);
    expect(fixture.timeline.map((point) => point.kilometre)).toEqual([[22.8], [], [22]]);
  });

  it('writes a renamed service point only to its matching location and retains all unsupported payloads', () => {
    const journey = importedJourney();
    const fixture = convert(journey);
    const point = fixture.timeline[0];
    if (point.kind !== 'servicePoint') throw new Error('Expected service point');
    point.name = 'Edited Mellingen';
    // Use the source address to make the one expected change, without changing TP_ID.
    const profile = journey.segmentProfiles[0];
    const area = profile.opaqueChildren![2] as OpaqueXmlElement;
    const location = area.children[0] as OpaqueXmlElement;
    const ident = location.children[0] as OpaqueXmlElement;
    const name = ident.children[2] as OpaqueXmlElement;
    const replacement = {
      ...name,
      children: [{ kind: 'text' as const, value: 'Edited Mellingen' }],
    };
    const editedIdent = { ...ident, children: [...ident.children.slice(0, 2), replacement] };
    const editedLocation = { ...location, children: [editedIdent, ...location.children.slice(1)] };
    const editedArea = { ...area, children: [editedLocation] };
    profile.opaqueChildren = profile.opaqueChildren!.map((node, index) =>
      index === 2 ? editedArea : node,
    );
    expect(projectFixtureToSfera(fixture)).toEqual(journey);
  });

  it('retains the source through repeated conversions and structured cloning', () => {
    const original = importedJourney();
    const first = projectFixtureToSfera(structuredClone(convert(original)));
    const second = projectFixtureToSfera(
      convert({
        ...first,
        segmentProfiles: [...first.segmentProfiles],
        trainCharacteristics: [...first.trainCharacteristics],
      }),
    );
    expect(second).toEqual(original);
  });

  it('retains ambiguous location identities without choosing the first location', () => {
    const journey = importedJourney();
    const area = journey.segmentProfiles[0].opaqueChildren![2] as OpaqueXmlElement;
    journey.segmentProfiles[0].opaqueChildren = journey.segmentProfiles[0].opaqueChildren!.map(
      (node, index) =>
        index === 2 ? { ...area, children: [...area.children, ...area.children] } : node,
    );
    const fixture = convert(journey);
    expect(fixture.timeline[0].locationAssociation).toBe('ambiguous');
    expect(projectFixtureToSfera(fixture)).toEqual(journey);
  });

  it('edits kilometre-marker values and local positions without disturbing other structures', () => {
    const fixture = convert();
    const marker = fixture.timeline.find((point) => point.kind === 'kilometreReference')!;
    if (marker.kind !== 'kilometreReference') throw new Error('Expected marker');
    marker.value = 21.9;
    marker.kilometre = [21.9];
    marker.localPositionMeters = 250;
    const projected = projectFixtureToSfera(fixture);
    const again = convert({
      ...projected,
      segmentProfiles: [...projected.segmentProfiles],
      trainCharacteristics: [...projected.trainCharacteristics],
    });
    const edited = again.timeline.find((point) => point.kind === 'kilometreReference');
    expect(edited?.localPositionMeters).toBe(250);
    expect(edited?.kilometre).toEqual([21.9]);
    expect(projected.journeyProfile).toEqual(importedJourney().journeyProfile);
  });

  it('keeps repeated segment occurrences in Advanced rather than merging their identities', () => {
    const journey = importedJourney();
    journey.journeyProfile.segmentProfileReferences.push({
      ...journey.journeyProfile.segmentProfileReferences[0],
      trainCharacteristicsRefs: [],
    });
    expect(reverseProjectSferaToFixture(journey)).toMatchObject({
      outcome: 'advanced-only',
      reason: 'RepeatedSegmentOccurrence',
    });
  });

  it('does not silently ignore unsupported structural edits', () => {
    const fixture = convert();
    fixture.timeline.pop();
    expect(() => projectFixtureToSfera(fixture)).toThrow('Adding or deleting points');
  });
});
