import { TestBed } from '@angular/core/testing';
import { strFromU8, unzipSync } from 'fflate/browser';
import type { JourneyPoint } from '../domain';
import { WorkspaceStore } from './workspace-store';

/** A TimingPoint and its TAF_TAP_Location at the location, with the code that makes it unique. */
function timingPoint(id: string, location: number, code: string): { point: string; area: string } {
  const reference = `<teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO><teltsi_LocationPrimaryCode>${code}</teltsi_LocationPrimaryCode>`;
  return {
    point: `<TimingPoint TP_ID="${id}" location="${location}"><TAF_TAP_LocationReference>${reference}</TAF_TAP_LocationReference></TimingPoint>`,
    area: `<TAF_TAP_Location startEndQualifier="StartsEnds" startLocation="${location}" endLocation="${location}"><TAF_TAP_LocationIdent>${reference}<teltsi_PrimaryLocationName>${id}</teltsi_PrimaryLocationName></TAF_TAP_LocationIdent></TAF_TAP_Location>`,
  };
}

function segmentProfile(
  id: string,
  length: number,
  timingPoints: readonly { point: string; area: string }[],
  signals: string,
  context: string,
): File {
  const text = `<?xml version="1.0" encoding="UTF-8"?>
<SegmentProfile SP_ID="${id}" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="${length}" SP_Name="${id}" SP_Status="Valid">
    <SP_Zone>
        <IM_ID>1285</IM_ID>
    </SP_Zone>
    <SP_Points>
        ${timingPoints.map(({ point }) => point).join('\n        ')}
        ${signals}
    </SP_Points>
    <SP_Areas>
        ${timingPoints.map(({ area }) => area).join('\n        ')}
    </SP_Areas>${context}
</SegmentProfile>
`;
  return new File([text], `SFERA_SP_${id}.xml`);
}

function constraints(ids: readonly string[]): string {
  return ids
    .map(
      (id) => `<TimingPointConstraints TP_StopSkipPass="Stopping_Point">
            <TimingPointReference><TP_ID_Reference TP_ID="${id}"/></TimingPointReference>
        </TimingPointConstraints>`,
    )
    .join('\n        ');
}

function signal(id: string, location: number): string {
  return `<Signal><Signal_ID signal_ID_Physical="${id}" location="${location}"/><SignalFunction>block</SignalFunction></Signal>`;
}

const REFERENCE_POINT = (location: number, kmRef: string, attributes = ''): string =>
  `<KilometreReferencePoint location="${location}"><KM_Reference kmRef="${kmRef}"${attributes}/></KilometreReferencePoint>`;

/**
 * An ascending line, one kilometre per 1000 m from km 10. Each JourneyPoint has a reference point
 * at its location, and a kilometre board stands at 500 m. The reference points are not sorted.
 */
const SP_KM = segmentProfile(
  'SP_KM',
  5000,
  [timingPoint('A', 0, '00001'), timingPoint('B', 1000, '00002'), timingPoint('C', 2000, '00003')],
  signal('S1', 1500),
  `
    <SP_ContextInformation>
        ${REFERENCE_POINT(1000, '11.0', ' ascending="true" virtualMarker="true"')}
        ${REFERENCE_POINT(0, '10.000', ' virtualMarker="true"')}
        ${REFERENCE_POINT(500, '10.5')}
        ${REFERENCE_POINT(2000, '12', ' virtualMarker="true"')}
        ${REFERENCE_POINT(1500, '11.5', ' virtualMarker="true"')}
    </SP_ContextInformation>`,
);

/** A line that descends and changes: Y stands where two lines meet, and has two references. */
const SP_OTHER = segmentProfile(
  'SP_OTHER',
  5000,
  [timingPoint('X', 0, '00011'), timingPoint('Y', 2000, '00012')],
  '',
  `
    <SP_ContextInformation>
        ${REFERENCE_POINT(0, '30', ' virtualMarker="true"')}
        ${REFERENCE_POINT(2000, '28', ' virtualMarker="true"')}
        ${REFERENCE_POINT(2000, '50', ' virtualMarker="true"')}
        ${REFERENCE_POINT(1000, 'not a number')}
    </SP_ContextInformation>`,
);

/** A SegmentProfile without reference points, and without an SP_ContextInformation. */
const SP_BARE = segmentProfile('SP_BARE', 3000, [timingPoint('Z', 0, '00021')], '', '');

const JOURNEY_PROFILE = new File(
  [
    `<?xml version="1.0" encoding="UTF-8"?>
<JourneyProfile JP_Status="Valid" JP_Version="1">
    <TrainIdentification>
        <OTN_ID>
            <teltsi_Company>1285</teltsi_Company>
            <teltsi_OperationalTrainNumber>9901</teltsi_OperationalTrainNumber>
            <teltsi_StartDate>2026-12-14</teltsi_StartDate>
        </OTN_ID>
    </TrainIdentification>
    <SegmentProfileReference SP_ID="SP_KM" SP_VersionMajor="1" SP_VersionMinor="0" SP_Direction="Nominal">
        ${constraints(['A', 'B', 'C'])}
    </SegmentProfileReference>
    <SegmentProfileReference SP_ID="SP_OTHER" SP_VersionMajor="1" SP_VersionMinor="0" SP_Direction="Nominal">
        ${constraints(['X', 'Y'])}
    </SegmentProfileReference>
    <SegmentProfileReference SP_ID="SP_BARE" SP_VersionMajor="1" SP_VersionMinor="0" SP_Direction="Nominal">
        ${constraints(['Z'])}
    </SegmentProfileReference>
</JourneyProfile>
`,
  ],
  'SFERA_JP_KM.xml',
);

/** The Journey in order: A, B, S1, C of SP_KM; X, Y of SP_OTHER; Z of SP_BARE. */
const JOURNEY_KEYS = [
  'tp:SP_KM/A',
  'tp:SP_KM/B',
  'sig:SP_KM/S1',
  'tp:SP_KM/C',
  'tp:SP_OTHER/X',
  'tp:SP_OTHER/Y',
  'tp:SP_BARE/Z',
];

describe('WorkspaceStore Kilometre references', () => {
  let store: WorkspaceStore;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [WorkspaceStore] });
    store = TestBed.inject(WorkspaceStore);
    await store.stageUpload([JOURNEY_PROFILE, SP_KM, SP_OTHER, SP_BARE]);
    await store.confirmUpload();
  });

  function point(key: string): JourneyPoint {
    const found = store.journeyPoints().find((candidate) => candidate.key === key);
    if (!found) {
      throw new Error(`No JourneyPoint ${key}`);
    }
    return found;
  }

  async function exported(fileName: string): Promise<string> {
    return strFromU8(
      unzipSync(new Uint8Array(await store.exportArchive().blob.arrayBuffer()))[fileName],
    );
  }

  /** The reference points of the file as location and kmRef, sorted by location. */
  async function references(segmentProfileId: string): Promise<[number, number][]> {
    const xml = new DOMParser().parseFromString(
      await exported(`SFERA_SP_${segmentProfileId}.xml`),
      'application/xml',
    );
    return Array.from(xml.getElementsByTagName('KilometreReferencePoint'))
      .map((element): [number, number] => [
        Number(element.getAttribute('location')),
        Number(element.getElementsByTagName('KM_Reference')[0].getAttribute('kmRef')),
      ])
      .filter(([, kmRef]) => Number.isFinite(kmRef))
      .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  }

  describe('reading', () => {
    it('lists the kmRef of the reference points at exactly the location of each JourneyPoint', () => {
      expect(
        store.journeyPoints().map(({ key, kilometreReferences }) => [key, kilometreReferences]),
      ).toEqual([
        ['tp:SP_KM/A', [10]],
        ['tp:SP_KM/B', [11]],
        ['sig:SP_KM/S1', [11.5]],
        ['tp:SP_KM/C', [12]],
        ['tp:SP_OTHER/X', [30]],
        ['tp:SP_OTHER/Y', [28, 50]],
        ['tp:SP_BARE/Z', []],
      ]);
    });

    it('orders the Journey by location, never by kilometre', () => {
      expect(store.journeyPoints().map(({ key }) => key)).toEqual(JOURNEY_KEYS);
    });
  });

  describe('typing a location', () => {
    it('moves the reference point along and interpolates its kilometre', async () => {
      store.setLocation('tp:SP_KM/B', 1200);

      expect(point('tp:SP_KM/B').kilometreReferences).toEqual([11.2]);
      expect(await references('SP_KM')).toEqual([
        [0, 10],
        [500, 10.5],
        [1200, 11.2],
        [1500, 11.5],
        [2000, 12],
      ]);
    });

    it('keeps the attributes of the moved reference point and leaves the board alone', async () => {
      store.setLocation('tp:SP_KM/B', 1200);

      const text = await exported('SFERA_SP_SP_KM.xml');
      expect(text).toContain('ascending="true" virtualMarker="true"');
      expect(text).toContain('<KM_Reference kmRef="10.5"/>');
      expect(text).toMatch(/<KilometreReferencePoint location="500">/);
    });

    it('keeps the references of a JourneyPoint with two', async () => {
      store.setLocation('tp:SP_OTHER/Y', 2500);

      expect(point('tp:SP_OTHER/Y').kilometreReferences).toEqual([28, 50]);
      expect((await references('SP_OTHER')).filter(([location]) => location === 2500)).toEqual([
        [2500, 28],
        [2500, 50],
      ]);
    });

    it('extrapolates beyond the last reference point', () => {
      store.setLocation('tp:SP_KM/C', 3000);

      expect(point('tp:SP_KM/C').kilometreReferences).toEqual([13]);
    });

    it('does not interpolate again when the location stays', async () => {
      store.setKilometreReferences('tp:SP_KM/B', [99]);

      store.setLocation('tp:SP_KM/B', 1000);

      expect(point('tp:SP_KM/B').kilometreReferences).toEqual([99]);
    });

    it('moves a Signal with its reference point', () => {
      store.setLocation('sig:SP_KM/S1', 1800);

      expect(point('sig:SP_KM/S1').kilometreReferences).toEqual([11.8]);
    });

    it('keeps the kilometre when the SegmentProfile has no other reference point', async () => {
      store.setKilometreReferences('tp:SP_BARE/Z', [7.5]);
      store.setLocation('tp:SP_BARE/Z', 800);

      expect(point('tp:SP_BARE/Z').kilometreReferences).toEqual([7.5]);
      expect(await references('SP_BARE')).toEqual([[800, 7.5]]);
    });
  });

  describe('typing a Kilometre reference', () => {
    it('adds a reference point at the location with virtualMarker, and changes no location', async () => {
      store.setKilometreReferences('tp:SP_KM/B', [11, 12.5]);

      expect(point('tp:SP_KM/B').kilometreReferences).toEqual([11, 12.5]);
      expect(point('tp:SP_KM/B').location).toBe(1000);
      expect(await exported('SFERA_SP_SP_KM.xml')).toContain(
        '<KM_Reference kmRef="12.5" virtualMarker="true"/>',
      );
    });

    it('keeps the text of a reference point whose value stays', async () => {
      store.setKilometreReferences('tp:SP_KM/A', [10, 3]);

      expect(await exported('SFERA_SP_SP_KM.xml')).toContain('kmRef="10.000"');
    });

    it('removes the reference point of a value that is gone', async () => {
      store.setKilometreReferences('tp:SP_OTHER/Y', [50]);

      expect(point('tp:SP_OTHER/Y').kilometreReferences).toEqual([50]);
      expect(await references('SP_OTHER')).toEqual([
        [0, 30],
        [2000, 50],
      ]);
    });

    it('leaves the kilometre boards where they are', async () => {
      store.setKilometreReferences('tp:SP_KM/A', []);

      expect(await references('SP_KM')).not.toContainEqual([0, 10]);
      expect(await references('SP_KM')).toContainEqual([500, 10.5]);
    });

    it('creates the SP_ContextInformation in the position the XSD requires', async () => {
      store.setKilometreReferences('tp:SP_BARE/Z', [4]);

      const text = await exported('SFERA_SP_SP_BARE.xml');
      expect(text.indexOf('</SP_Areas>')).toBeLessThan(text.indexOf('<SP_ContextInformation>'));
      expect(text.indexOf('<SP_ContextInformation>')).toBeLessThan(
        text.indexOf('</SegmentProfile>'),
      );
      expect(point('tp:SP_BARE/Z').kilometreReferences).toEqual([4]);
    });

    it('holds until the next placement replaces it', () => {
      store.setKilometreReferences('tp:SP_KM/B', [99]);
      expect(point('tp:SP_KM/B').kilometreReferences).toEqual([99]);

      store.setLocation('tp:SP_KM/B', 1200);

      expect(point('tp:SP_KM/B').kilometreReferences).toEqual([11.2]);
    });
  });

  describe('dragging inside the SegmentProfile', () => {
    it('gives every moved JourneyPoint a kilometre from the reference points that stayed', async () => {
      store.moveJourneyPoint('tp:SP_KM/A', 3);

      expect(store.journeyPoints().map(({ key }) => key)).toEqual([
        'tp:SP_KM/B',
        'sig:SP_KM/S1',
        'tp:SP_KM/C',
        'tp:SP_KM/A',
        'tp:SP_OTHER/X',
        'tp:SP_OTHER/Y',
        'tp:SP_BARE/Z',
      ]);
      expect(await references('SP_KM')).toEqual([
        [0, 10],
        [500, 10.5],
        [1000, 11],
        [1500, 11.5],
        [2000, 12],
      ]);
      expect(point('tp:SP_KM/A').kilometreReferences).toEqual([12]);
    });
  });

  describe('moving to another SegmentProfile', () => {
    it('takes the reference point to the other file and leaves none behind', async () => {
      store.moveJourneyPoint('tp:SP_KM/B', 5);

      const moved = point('tp:SP_OTHER/B');
      expect(moved.segmentProfileId).toBe('SP_OTHER');
      expect(moved.kilometreReferences).toHaveLength(1);
      expect(await references('SP_KM')).not.toContainEqual([1000, 11]);
      expect(await references('SP_OTHER')).toContainEqual([
        moved.location,
        moved.kilometreReferences[0],
      ]);
      expect(await exported('SFERA_SP_SP_OTHER.xml')).toContain(
        'ascending="true" virtualMarker="true"',
      );
    });

    it('creates the SP_ContextInformation of a SegmentProfile that has none', async () => {
      store.moveJourneyPoint('tp:SP_KM/B', 6);

      const moved = point('tp:SP_BARE/B');
      expect(moved.segmentProfileId).toBe('SP_BARE');
      expect(moved.kilometreReferences).toEqual([11]);
      expect(await exported('SFERA_SP_SP_BARE.xml')).toContain('<SP_ContextInformation>');
    });
  });

  describe('adding a JourneyPoint', () => {
    const draft = { kind: 'signal', signalName: 'New', functions: [] } as const;

    it('writes the typed Kilometre reference exactly', async () => {
      const result = store.addJourneyPoint({ ...draft, kilometreReference: 77.25 }, 5);

      expect(result.ok && point(result.key).kilometreReferences).toEqual([77.25]);
      expect(await exported('SFERA_SP_SP_OTHER.xml')).toContain(
        'kmRef="77.25" virtualMarker="true"',
      );
    });

    it('interpolates a kilometre when the field is empty', () => {
      const result = store.addJourneyPoint(draft, 5);

      expect(result.ok).toBe(true);
      const added = result.ok ? point(result.key) : undefined;
      expect(added?.segmentProfileId).toBe('SP_OTHER');
      expect(added?.kilometreReferences).toHaveLength(1);
    });

    it('gives none in a SegmentProfile without a reference point', async () => {
      const result = store.addJourneyPoint(draft, 7);

      expect(result.ok && point(result.key).kilometreReferences).toEqual([]);
      expect(await exported('SFERA_SP_SP_BARE.xml')).not.toContain('KilometreReferencePoint');
    });
  });

  describe('deleting a JourneyPoint', () => {
    it('takes its reference point with it and leaves the board', async () => {
      store.deleteJourneyPoint('tp:SP_KM/B');

      expect(await references('SP_KM')).toEqual([
        [0, 10],
        [500, 10.5],
        [1500, 11.5],
        [2000, 12],
      ]);
    });

    it('keeps the reference points that another JourneyPoint at the same location keeps', () => {
      store.setLocation('sig:SP_KM/S1', 2000);
      store.deleteJourneyPoint('tp:SP_KM/C');

      expect(point('sig:SP_KM/S1').kilometreReferences).toEqual([12, 12]);
    });
  });
});
