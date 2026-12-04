import { TestBed } from '@angular/core/testing';
import { strFromU8, unzipSync } from 'fflate/browser';
import journeyProfile from './fixtures/SFERA_JP_TEST.xml' with { loader: 'text' };
import longSegment from './fixtures/SFERA_SP_LONG.xml' with { loader: 'text' };
import shortSegment from './fixtures/SFERA_SP_SHORT.xml' with { loader: 'text' };
import trainCharacteristics from './fixtures/SFERA_TC_TEST.xml' with { loader: 'text' };
import notWellFormed from './fixtures/not-well-formed.xml' with { loader: 'text' };
import unsupportedRoot from './fixtures/unsupported-root.xml' with { loader: 'text' };
import type { JourneyPoint, ServicePoint, Signal } from '../domain';
import type { AddResult } from './journey-add';
import { WorkspaceStore } from './workspace-store';

const JP = new File([journeyProfile], 'SFERA_JP_TEST.xml');
const SP_LONG = new File([longSegment], 'SFERA_SP_LONG.xml');
const SP_SHORT = new File([shortSegment], 'SFERA_SP_SHORT.xml');
const TC = new File([trainCharacteristics], 'SFERA_TC_TEST.xml');
const BROKEN = new File([notWellFormed], 'not-well-formed.xml');
const MESSAGE = new File([unsupportedRoot], 'unsupported-root.xml');

describe('WorkspaceStore', () => {
  let store: WorkspaceStore;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [WorkspaceStore] });
    store = TestBed.inject(WorkspaceStore);
  });

  function point(key: string): JourneyPoint {
    const found = store.journeyPoints().find((candidate) => candidate.key === key);
    if (!found) {
      throw new Error(`No JourneyPoint ${key}`);
    }
    return found;
  }

  function servicePoint(key: string): ServicePoint {
    return point(key) as ServicePoint;
  }

  function signal(key: string): Signal {
    return point(key) as Signal;
  }

  async function unzipExport(): Promise<Record<string, string>> {
    return unzip(store.exportArchive().blob);
  }

  async function exported(fileName: string): Promise<string> {
    return (await unzip(store.exportArchive().blob))[fileName];
  }

  describe('JourneyPoints', () => {
    it('lists the Service Points and Signals of the Journey in journey order', async () => {
      await store.upload([SP_SHORT, TC, JP, SP_LONG]);

      expect(store.journeyPoints()).toEqual([
        {
          kind: 'servicePoint',
          key: 'tp:Alpwil',
          segmentIndex: 0,
          segmentProfileId: 'SP_LONG',
          location: 0,
          documentOrder: 0,
          timingPointId: 'Alpwil',
          tafTapLocationFound: true,
          name: 'Alpwil',
          abbreviation: 'AW',
          countryCode: 'CH',
          primaryLocationCode: '00001',
          stopSkipPass: 'Stopping_Point',
        },
        {
          kind: 'signal',
          key: 'sig:S1',
          segmentIndex: 0,
          segmentProfileId: 'SP_LONG',
          location: 0,
          documentOrder: 3,
          signalName: 'A1',
          functions: ['exit'],
        },
        {
          kind: 'servicePoint',
          key: 'tp:Bachtal',
          segmentIndex: 0,
          segmentProfileId: 'SP_LONG',
          location: 120000,
          documentOrder: 1,
          timingPointId: 'Bachtal',
          tafTapLocationFound: true,
          name: 'Bachtal',
          abbreviation: 'BT',
          countryCode: 'CH',
          primaryLocationCode: '00002',
          stopSkipPass: 'Passing_Point',
        },
        {
          kind: 'signal',
          key: 'sig:S2',
          segmentIndex: 0,
          segmentProfileId: 'SP_LONG',
          location: 240000,
          documentOrder: 4,
          signalName: 'B240',
          functions: ['block', 'distantOrRepeater'],
        },
        {
          kind: 'signal',
          key: 'sig:S3',
          segmentIndex: 0,
          segmentProfileId: 'SP_LONG',
          location: 240000,
          documentOrder: 5,
          signalName: undefined,
          functions: ['entry'],
        },
        {
          kind: 'signal',
          key: 'sig:S1#2',
          segmentIndex: 2,
          segmentProfileId: 'SP_SHORT',
          location: 300,
          documentOrder: 2,
          signalName: 'C300',
          functions: ['entry'],
        },
        {
          kind: 'servicePoint',
          key: 'tp:Bachtal#2',
          segmentIndex: 2,
          segmentProfileId: 'SP_SHORT',
          location: 500,
          documentOrder: 0,
          timingPointId: 'Bachtal',
          tafTapLocationFound: true,
          name: 'Bachtal',
          abbreviation: 'BT',
          countryCode: 'CH',
          primaryLocationCode: '00002',
          stopSkipPass: 'Skipped_Stopping_Point',
        },
        {
          kind: 'servicePoint',
          key: 'tp:Chilchberg',
          segmentIndex: 2,
          segmentProfileId: 'SP_SHORT',
          location: 800,
          documentOrder: 1,
          timingPointId: 'Chilchberg',
          tafTapLocationFound: false,
          name: undefined,
          abbreviation: undefined,
          countryCode: 'CH',
          primaryLocationCode: '00099',
          stopSkipPass: 'Stopping_Point',
        },
      ]);
    });
  });

  describe('SegmentProfiles', () => {
    it('lists the SegmentProfile of every SegmentProfileReference in JourneyProfile order', async () => {
      await store.upload([SP_SHORT, TC, JP, SP_LONG]);

      expect(store.segmentProfiles()).toEqual([
        {
          segmentIndex: 0,
          segmentProfileId: 'SP_LONG',
          resolved: true,
          inserted: false,
          name: 'Alpwil - Dorfmatt',
          length: 250000,
        },
        { segmentIndex: 1, segmentProfileId: 'SP_MISSING', resolved: false },
        {
          segmentIndex: 2,
          segmentProfileId: 'SP_SHORT',
          resolved: true,
          inserted: false,
          name: 'Bachtal - Chilchberg',
          length: 1000,
        },
      ]);
    });

    it('lists nothing before an upload and without a JourneyProfile', async () => {
      expect(store.segmentProfiles()).toEqual([]);

      await store.upload([SP_LONG, SP_SHORT]);

      expect(store.segmentProfiles()).toEqual([]);
    });
  });

  describe('upload', () => {
    it('holds no Journey before the first upload', () => {
      expect(store.journeyLoaded()).toBe(false);
      expect(store.journeyPoints()).toEqual([]);
      expect(store.skippedFiles()).toEqual([]);
    });

    it('skips files it cannot hold as documents and loads the others', async () => {
      await store.upload([BROKEN, JP, MESSAGE, SP_LONG]);

      expect(store.skippedFiles()).toEqual([
        { fileName: 'not-well-formed.xml', reason: 'notWellFormed' },
        {
          fileName: 'unsupported-root.xml',
          reason: 'unsupportedRoot',
          root: 'SFERA_G2B_ReplyMessage',
        },
      ]);
      expect(store.journeyLoaded()).toBe(true);
      expect(store.journeyPoints().map((point) => point.key)).toEqual([
        'tp:Alpwil',
        'sig:S1',
        'tp:Bachtal',
        'sig:S2',
        'sig:S3',
      ]);
    });

    it('accepts a file with invalid content', async () => {
      const invalid = new File(
        ['<?xml version="1.0"?>\n<TrainCharacteristics><Unknown/></TrainCharacteristics>\n'],
        'invalid.xml',
      );

      await store.upload([invalid]);

      expect(store.skippedFiles()).toEqual([]);
      expect(store.journeyLoaded()).toBe(true);
    });

    it('replaces the whole Journey and its skipped files on a new upload', async () => {
      await store.upload([JP, SP_LONG, BROKEN]);
      await store.upload([SP_SHORT]);

      expect(store.skippedFiles()).toEqual([]);
      expect(Object.keys(await unzip(store.exportArchive().blob))).toEqual(['SFERA_SP_SHORT.xml']);
    });

    it('shows no JourneyPoints without a JourneyProfile', async () => {
      await store.upload([SP_LONG, SP_SHORT, TC]);

      expect(store.journeyLoaded()).toBe(true);
      expect(store.journeyPoints()).toEqual([]);
    });
  });

  describe('editing a Service Point', () => {
    beforeEach(() => store.upload([JP, SP_LONG, SP_SHORT, TC]));

    it('renames the TAF_TAP_Location, so every Service Point that refers to it changes', async () => {
      store.setServicePointName('tp:Bachtal', 'Bachtal Süd');

      expect(servicePoint('tp:Bachtal').name).toBe('Bachtal Süd');
      expect(servicePoint('tp:Bachtal#2').name).toBe('Bachtal Süd');
      expect(await exported('SFERA_SP_SHORT.xml')).toContain(
        '<teltsi_PrimaryLocationName>Bachtal Süd</teltsi_PrimaryLocationName>',
      );
    });

    it('removes the name element when the name is cleared, and adds it back indented', async () => {
      store.setServicePointName('tp:Alpwil', '  ');

      expect(servicePoint('tp:Alpwil').name).toBeUndefined();
      expect(await exported('SFERA_SP_LONG.xml')).not.toContain('teltsi_PrimaryLocationName');

      store.setServicePointName('tp:Alpwil', 'Alpwil Dorf');

      expect(await exported('SFERA_SP_LONG.xml')).toContain(
        [
          '                <teltsi_LocationPrimaryCode>00001</teltsi_LocationPrimaryCode>',
          '                <teltsi_PrimaryLocationName>Alpwil Dorf</teltsi_PrimaryLocationName>',
          '            </TAF_TAP_LocationIdent>',
        ].join('\n'),
      );
    });

    it('sets the abbreviation of the TAF_TAP_Location, and removes it when cleared', async () => {
      store.setServicePointAbbreviation('tp:Bachtal#2', 'BTS');

      expect(servicePoint('tp:Bachtal').abbreviation).toBe('BTS');
      expect(await exported('SFERA_SP_SHORT.xml')).toContain('TAF_TAP_location_abbreviation="BTS"');

      store.setServicePointAbbreviation('tp:Bachtal#2', '');

      expect(servicePoint('tp:Bachtal').abbreviation).toBeUndefined();
    });

    it('sets stop, skip or pass on the constraint of this Service Point only', async () => {
      store.setStopSkipPass('tp:Bachtal', 'Stopping_Point');

      expect(servicePoint('tp:Bachtal').stopSkipPass).toBe('Stopping_Point');
      expect(servicePoint('tp:Bachtal#2').stopSkipPass).toBe('Skipped_Stopping_Point');
      expect(await exported('SFERA_JP_TEST.xml')).not.toContain('Passing_Point');
    });
  });

  describe('changing a location code', () => {
    beforeEach(() => store.upload([JP, SP_LONG, SP_SHORT, TC]));

    it('changes the TAF_TAP_Location and every TimingPoint that refers to it', async () => {
      expect(
        store.setLocationCode('tp:Bachtal', { countryCode: 'CH', primaryLocationCode: '00042' }),
      ).toBeUndefined();

      for (const key of ['tp:Bachtal', 'tp:Bachtal#2']) {
        expect(servicePoint(key)).toMatchObject({
          countryCode: 'CH',
          primaryLocationCode: '00042',
          tafTapLocationFound: true,
          name: 'Bachtal',
        });
      }
      expect(await exported('SFERA_SP_LONG.xml')).not.toContain('00002');
      expect(await exported('SFERA_SP_SHORT.xml')).not.toContain('00002');
    });

    it('also changes TimingPoints that are not Service Points of the Journey', async () => {
      store.setLocationCode('tp:Alpwil', { countryCode: 'CH', primaryLocationCode: '00011' });

      expect(await exported('SFERA_SP_LONG.xml')).not.toContain('00001');
    });

    it('refuses a code that another TAF_TAP_Location has, and changes nothing', async () => {
      const before = await exported('SFERA_SP_SHORT.xml');

      expect(
        store.setLocationCode('tp:Bachtal', { countryCode: 'CH', primaryLocationCode: '00001' }),
      ).toEqual({
        reason: 'locationCodeInUse',
        usedBy: 'Alpwil',
      });
      expect(servicePoint('tp:Bachtal').primaryLocationCode).toBe('00002');
      expect(await exported('SFERA_SP_SHORT.xml')).toBe(before);
    });

    it('refuses a code without a country code or primary location code', () => {
      expect(
        store.setLocationCode('tp:Bachtal', { countryCode: 'CH', primaryLocationCode: ' ' }),
      ).toEqual({
        reason: 'locationCodeIncomplete',
      });
      expect(servicePoint('tp:Bachtal').primaryLocationCode).toBe('00002');
    });

    it('refuses a code that a TimingPoint without a TAF_TAP_Location refers to', () => {
      expect(
        store.setLocationCode('tp:Bachtal', { countryCode: 'CH', primaryLocationCode: '00099' }),
      ).toEqual({ reason: 'locationCodeInUse', usedBy: 'Chilchberg' });
      expect(servicePoint('tp:Chilchberg').primaryLocationCode).toBe('00099');
      expect(servicePoint('tp:Bachtal').primaryLocationCode).toBe('00002');
    });

    it('changes only the reference of a Service Point whose TAF_TAP_Location is missing', () => {
      store.setLocationCode('tp:Chilchberg', { countryCode: 'CH', primaryLocationCode: '00098' });

      expect(servicePoint('tp:Chilchberg')).toMatchObject({
        primaryLocationCode: '00098',
        tafTapLocationFound: false,
      });
    });
  });

  describe('typing a location', () => {
    beforeEach(() => store.upload([JP, SP_LONG, SP_SHORT, TC]));

    it('moves a Service Point within its SegmentProfile and shifts its TAF_TAP_Location there', async () => {
      store.setLocation('tp:Alpwil', 100);

      expect(
        store
          .journeyPoints()
          .map((candidate) => candidate.key)
          .slice(0, 2),
      ).toEqual(['sig:S1', 'tp:Alpwil']);
      expect(servicePoint('tp:Alpwil').location).toBe(100);
      expect(await exported('SFERA_SP_LONG.xml')).toContain(
        'startLocation="100" endLocation="100"',
      );
    });

    it('leaves a TAF_TAP_Location in another SegmentProfile where it is', async () => {
      store.setLocation('tp:Bachtal', 125000);

      expect(servicePoint('tp:Bachtal').location).toBe(125000);
      expect(await exported('SFERA_SP_SHORT.xml')).toContain(
        'startLocation="400" endLocation="600"',
      );
    });

    it('moves a Signal', async () => {
      store.setLocation('sig:S2', 1000.5);

      expect(signal('sig:S2').location).toBe(1000.5);
      expect(await exported('SFERA_SP_LONG.xml')).toContain(
        '<Signal_ID signal_ID_Physical="S2" location="1000.5"/>',
      );
    });

    it('ignores a location that is negative or not a number', () => {
      store.setLocation('sig:S2', -1);
      store.setLocation('sig:S2', NaN);

      expect(signal('sig:S2').location).toBe(240000);
    });
  });

  describe('dragging a JourneyPoint', () => {
    beforeEach(() => store.upload([JP, SP_LONG, SP_SHORT, TC]));

    function keys(): string[] {
      return store.journeyPoints().map((candidate) => candidate.key);
    }

    it('puts a Signal at the midpoint of its new neighbours', async () => {
      store.moveJourneyPoint('sig:S2', 2);

      expect(keys().slice(0, 4)).toEqual(['tp:Alpwil', 'sig:S1', 'sig:S2', 'tp:Bachtal']);
      expect(signal('sig:S2').location).toBe(60000);
      expect(await exported('SFERA_SP_LONG.xml')).toContain(
        '<Signal_ID signal_ID_Physical="S2" location="60000"/>',
      );
    });

    it('replaces a typed location of a Service Point and shifts its TAF_TAP_Location', async () => {
      store.setLocation('tp:Alpwil', 50);
      store.moveJourneyPoint('tp:Alpwil', 2);

      expect(keys().slice(0, 4)).toEqual(['sig:S1', 'tp:Bachtal', 'tp:Alpwil', 'sig:S2']);
      expect(servicePoint('tp:Alpwil').location).toBe(180000);
      expect(await exported('SFERA_SP_LONG.xml')).toContain(
        'startLocation="180000" endLocation="180000"',
      );
    });

    it('takes the midpoint to the end of the SegmentProfile below its last JourneyPoint', () => {
      store.moveJourneyPoint('tp:Bachtal#2', 7);

      expect(keys().at(-1)).toBe('tp:Bachtal#2');
      expect(servicePoint('tp:Bachtal#2').location).toBe(900);
    });
  });

  describe('dragging a JourneyPoint to another SegmentProfile', () => {
    const S3_BLOCK = [
      '',
      '',
      '        <Signal>',
      '            <Signal_ID signal_ID_Physical="S3" location="240000"/>',
      '            <SignalFunction>entry</SignalFunction>',
      '        </Signal>',
    ].join('\n');

    beforeEach(() => store.upload([JP, SP_LONG, SP_SHORT, TC]));

    function keys(): string[] {
      return store.journeyPoints().map((candidate) => candidate.key);
    }

    it('moves a Signal down to the SegmentProfile of the JourneyPoint above it', async () => {
      store.moveJourneyPoint('sig:S3', 5);

      expect(keys()).toEqual([
        'tp:Alpwil',
        'sig:S1',
        'tp:Bachtal',
        'sig:S2',
        'sig:S1#2',
        'sig:S3',
        'tp:Bachtal#2',
        'tp:Chilchberg',
      ]);
      expect(signal('sig:S3')).toMatchObject({ segmentProfileId: 'SP_SHORT', location: 400 });
      expect(await exported('SFERA_SP_LONG.xml')).toBe(
        joinStartTags(longSegment).replace(S3_BLOCK, ''),
      );
      expect(await exported('SFERA_SP_SHORT.xml')).toContain(
        [
          '        </Signal>',
          '',
          '        <Signal>',
          '            <Signal_ID signal_ID_Physical="S3" location="400"/>',
          '            <SignalFunction>entry</SignalFunction>',
          '        </Signal>',
          '    </SP_Points>',
        ].join('\n'),
      );
      expect(await exported('SFERA_JP_TEST.xml')).toBe(joinStartTags(journeyProfile));
    });

    it('moves a Signal up to the SegmentProfile of the JourneyPoint above it', async () => {
      store.moveJourneyPoint('sig:S1#2', 5);

      expect(signal('sig:S1#2')).toMatchObject({ segmentProfileId: 'SP_LONG', location: 245000 });
      expect(keys().slice(0, 7)).toEqual([
        'tp:Alpwil',
        'sig:S1',
        'tp:Bachtal',
        'sig:S2',
        'sig:S3',
        'sig:S1#2',
        'tp:Bachtal#2',
      ]);
      expect(await exported('SFERA_SP_LONG.xml')).toContain(
        [
          '        </Signal>',
          '',
          '        <Signal>',
          '            <Signal_ID signal_ID_Physical="S1" location="245000"/>',
          '            <SignalFunction>entry</SignalFunction>',
          '            <SignalPhysicalCharacteristics visualIdentifier="C300"/>',
          '        </Signal>',
          '    </SP_Points>',
        ].join('\n'),
      );
      expect(await exported('SFERA_SP_SHORT.xml')).not.toContain('<Signal>');
    });

    it('moves a Service Point down with its TimingPoint, constraint and TAF_TAP_Location', async () => {
      store.moveJourneyPoint('tp:Alpwil', 5);

      expect(servicePoint('tp:Alpwil')).toMatchObject({
        segmentProfileId: 'SP_SHORT',
        location: 400,
        tafTapLocationFound: true,
        name: 'Alpwil',
        stopSkipPass: 'Stopping_Point',
      });
      const shortProfile = await exported('SFERA_SP_SHORT.xml');
      expect(shortProfile).toContain(
        [
          '    <SP_Points>',
          '        <TimingPoint TP_ID="Alpwil" location="400">',
          '            <TAF_TAP_LocationReference>',
          '                <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>',
          '                <teltsi_LocationPrimaryCode>00001</teltsi_LocationPrimaryCode>',
          '            </TAF_TAP_LocationReference>',
          '        </TimingPoint>',
          '        <TimingPoint TP_ID="Bachtal" location="500">',
        ].join('\n'),
      );
      expect(shortProfile).toContain('startLocation="400" endLocation="400"');
      expect(shortProfile).toContain(
        '<teltsi_PrimaryLocationName>Alpwil</teltsi_PrimaryLocationName>',
      );
      const longProfile = await exported('SFERA_SP_LONG.xml');
      expect(longProfile).not.toContain('TP_ID="Alpwil"');
      expect(longProfile).not.toContain('<teltsi_PrimaryLocationName>Alpwil<');
      expect(longProfile).toContain('<SP_Areas>\n        <Tunnel');
      const journey = await exported('SFERA_JP_TEST.xml');
      expect(journey).toContain(
        [
          '        <SP_Zone>',
          '            <IM_ID>1285</IM_ID>',
          '        </SP_Zone>',
          '',
          '        <TimingPointConstraints TP_StopSkipPass="Stopping_Point" TP_latestArrivalTime="2026-12-03T08:00:00Z">',
          '            <TimingPointReference>',
          '                <TP_ID_Reference TP_ID="Alpwil"/>',
          '            </TimingPointReference>',
          '            <StoppingPointDepartureDetails departureTime="2026-12-03T08:01:00Z"/>',
          '        </TimingPointConstraints>',
          '',
          '        <TimingPointConstraints TP_StopSkipPass="Skipped_Stopping_Point">',
        ].join('\n'),
      );
      expect(journey.indexOf('TP_ID="Alpwil"')).toBeGreaterThan(
        journey.indexOf('SP_ID="SP_SHORT"'),
      );
    });

    it('moves a Service Point up to the XSD position in location order', async () => {
      store.moveJourneyPoint('tp:Chilchberg', 5);

      expect(servicePoint('tp:Chilchberg')).toMatchObject({
        segmentProfileId: 'SP_LONG',
        location: 245000,
        tafTapLocationFound: false,
      });
      const longProfile = await exported('SFERA_SP_LONG.xml');
      expect(longProfile).toContain(
        [
          '        </TimingPoint>',
          '',
          '        <TimingPoint TP_ID="Chilchberg" location="245000">',
          '            <TAF_TAP_LocationReference>',
          '                <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>',
          '                <teltsi_LocationPrimaryCode>00099</teltsi_LocationPrimaryCode>',
          '            </TAF_TAP_LocationReference>',
          '        </TimingPoint>',
          '',
          '        <Signal>',
        ].join('\n'),
      );
      expect(await exported('SFERA_SP_SHORT.xml')).not.toContain('TP_ID="Chilchberg"');
      const journey = await exported('SFERA_JP_TEST.xml');
      expect(journey).toContain(
        [
          '                <TP_ID_Reference TP_ID="Ghost"/>',
          '            </TimingPointReference>',
          '        </TimingPointConstraints>',
          '',
          '        <TimingPointConstraints TP_StopSkipPass="Stopping_Point">',
          '            <TimingPointReference>',
          '                <TP_ID_Reference TP_ID="Chilchberg"/>',
          '            </TimingPointReference>',
          '        </TimingPointConstraints>',
          '',
          '        <TrainCharacteristicsRef',
        ].join('\n'),
      );
    });

    it('turns a TAF_TAP_Location from another SegmentProfile into a point at the new location', async () => {
      store.moveJourneyPoint('tp:Bachtal', 5);

      expect(servicePoint('tp:Bachtal')).toMatchObject({
        segmentProfileId: 'SP_SHORT',
        location: 400,
        tafTapLocationFound: true,
      });
      const shortProfile = await exported('SFERA_SP_SHORT.xml');
      expect(shortProfile).toContain('startLocation="400" endLocation="400"');
      expect(shortProfile).not.toContain('endLocation="600"');
    });

    describe('with a TimingPoint of its own in SP_SHORT', () => {
      beforeEach(() => {
        const renamedShort = shortSegment.replaceAll('TP_ID="Bachtal"', 'TP_ID="Bachtal_S"');
        const last = journeyProfile.lastIndexOf('TP_ID="Bachtal"');
        const renamedJourney =
          journeyProfile.slice(0, last) +
          'TP_ID="Bachtal_S"' +
          journeyProfile.slice(last + 'TP_ID="Bachtal"'.length);
        return store.upload([
          new File([renamedJourney], 'SFERA_JP_TEST.xml'),
          SP_LONG,
          new File([renamedShort], 'SFERA_SP_SHORT.xml'),
          TC,
        ]);
      });

      it('keeps the offset of a TAF_TAP_Location from the same SegmentProfile', async () => {
        store.moveJourneyPoint('tp:Bachtal_S', 5);

        expect(servicePoint('tp:Bachtal_S')).toMatchObject({
          segmentProfileId: 'SP_LONG',
          location: 245000,
          tafTapLocationFound: true,
        });
        const longProfile = await exported('SFERA_SP_LONG.xml');
        expect(longProfile).toContain('startLocation="244900" endLocation="245100"');
        expect(longProfile).toContain(
          [
            '        </TAF_TAP_Location>',
            '        <TAF_TAP_Location startEndQualifier="StartsEnds" startLocation="244900" endLocation="245100" TAF_TAP_location_abbreviation="BT" TAF_TAP_location_type="station">',
          ].join('\n'),
        );
        const shortProfile = await exported('SFERA_SP_SHORT.xml');
        expect(shortProfile).not.toContain('TP_ID="Bachtal_S"');
        expect(shortProfile).not.toContain('<teltsi_PrimaryLocationName>');
        expect(shortProfile).toContain('<SP_Areas>\n    </SP_Areas>');
      });
    });
  });

  describe('dragging a Segment boundary', () => {
    const BOUNDARY_JP = `<JourneyProfile>
    <SegmentProfileReference SP_ID="SP_A" SP_VersionMajor="1" SP_VersionMinor="0">
        <TimingPointConstraints TP_StopSkipPass="Stopping_Point">
            <TimingPointReference>
                <TP_ID_Reference TP_ID="Aa"/>
            </TimingPointReference>
        </TimingPointConstraints>
    </SegmentProfileReference>
    <SegmentProfileReference SP_ID="SP_B" SP_VersionMajor="1" SP_VersionMinor="0">
        <TimingPointConstraints TP_StopSkipPass="Passing_Point">
            <TimingPointReference>
                <TP_ID_Reference TP_ID="Bb"/>
            </TimingPointReference>
        </TimingPointConstraints>
    </SegmentProfileReference>
    <SegmentProfileReference SP_ID="SP_EMPTY" SP_VersionMajor="1" SP_VersionMinor="0"/>
</JourneyProfile>
`;
    const BOUNDARY_SP_A = `<SegmentProfile SP_ID="SP_A" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="1000">
    <SP_Points>
        <TimingPoint TP_ID="Aa" location="100">
            <TAF_TAP_LocationReference>
                <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>
                <teltsi_LocationPrimaryCode>00001</teltsi_LocationPrimaryCode>
            </TAF_TAP_LocationReference>
        </TimingPoint>

        <Signal>
            <Signal_ID signal_ID_Physical="sA1" location="300"/>
        </Signal>

        <Signal>
            <Signal_ID signal_ID_Physical="sA2" location="400"/>
        </Signal>
    </SP_Points>
    <SP_Areas>
        <Tunnel startEndQualifier="StartsEnds" startLocation="50" endLocation="60" tunnelCategory="DoubleTrack"/>
        <TAF_TAP_Location startEndQualifier="StartsEnds" startLocation="100" endLocation="100">
            <TAF_TAP_LocationIdent>
                <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>
                <teltsi_LocationPrimaryCode>00001</teltsi_LocationPrimaryCode>
                <teltsi_PrimaryLocationName>Alpha</teltsi_PrimaryLocationName>
            </TAF_TAP_LocationIdent>
        </TAF_TAP_Location>
    </SP_Areas>
</SegmentProfile>
`;
    const BOUNDARY_SP_B = `<SegmentProfile SP_ID="SP_B" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="800">
    <SP_Points>
        <TimingPoint TP_ID="Bb" location="500">
            <TAF_TAP_LocationReference>
                <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>
                <teltsi_LocationPrimaryCode>00002</teltsi_LocationPrimaryCode>
            </TAF_TAP_LocationReference>
        </TimingPoint>

        <Signal>
            <Signal_ID signal_ID_Physical="sB1" location="200"/>
        </Signal>
    </SP_Points>
    <SP_Areas>
        <TAF_TAP_Location startEndQualifier="StartsEnds" startLocation="480" endLocation="520">
            <TAF_TAP_LocationIdent>
                <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>
                <teltsi_LocationPrimaryCode>00002</teltsi_LocationPrimaryCode>
                <teltsi_PrimaryLocationName>Beta</teltsi_PrimaryLocationName>
            </TAF_TAP_LocationIdent>
        </TAF_TAP_Location>
    </SP_Areas>
</SegmentProfile>
`;
    const BOUNDARY_SP_EMPTY = `<SegmentProfile SP_ID="SP_EMPTY" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="600">
    <SP_Points/>
</SegmentProfile>
`;

    beforeEach(() =>
      store.upload([
        new File([BOUNDARY_JP], 'SFERA_JP_B.xml'),
        new File([BOUNDARY_SP_A], 'SFERA_SP_A.xml'),
        new File([BOUNDARY_SP_B], 'SFERA_SP_B.xml'),
        new File([BOUNDARY_SP_EMPTY], 'SFERA_SP_EMPTY.xml'),
      ]),
    );

    function placed(): string[] {
      return store
        .journeyPoints()
        .map((candidate) => `${candidate.segmentProfileId} ${candidate.key} ${candidate.location}`);
    }

    it('starts from a Journey with the cards in their SegmentProfiles', () => {
      expect(placed()).toEqual([
        'SP_A tp:Aa 100',
        'SP_A sig:sA1 300',
        'SP_A sig:sA2 400',
        'SP_B sig:sB1 200',
        'SP_B tp:Bb 500',
      ]);
    });

    it('moves the last cards up to the next SegmentProfile, spread over its start', async () => {
      expect(store.moveSegmentBoundary(1, -2)).toBe(2);

      expect(placed()).toEqual([
        'SP_A tp:Aa 100',
        'SP_B sig:sA1 67',
        'SP_B sig:sA2 133',
        'SP_B sig:sB1 200',
        'SP_B tp:Bb 500',
      ]);
      const [lengthA, lengthB] = store
        .segmentProfiles()
        .map((segment) => segment.resolved && segment.length);
      expect([lengthA, lengthB]).toEqual([1000, 800]);
      expect(await exported('SFERA_SP_A.xml')).toBe(
        joinStartTags(BOUNDARY_SP_A).replace(
          [
            '',
            '',
            '        <Signal>',
            '            <Signal_ID signal_ID_Physical="sA1" location="300"/>',
            '        </Signal>',
            '',
            '        <Signal>',
            '            <Signal_ID signal_ID_Physical="sA2" location="400"/>',
            '        </Signal>',
          ].join('\n'),
          '',
        ),
      );
      expect(await exported('SFERA_SP_B.xml')).toContain(
        [
          '        </TimingPoint>',
          '',
          '        <Signal>',
          '            <Signal_ID signal_ID_Physical="sA1" location="67"/>',
          '        </Signal>',
          '',
          '        <Signal>',
          '            <Signal_ID signal_ID_Physical="sA2" location="133"/>',
          '        </Signal>',
          '',
          '        <Signal>',
          '            <Signal_ID signal_ID_Physical="sB1" location="200"/>',
          '        </Signal>',
          '    </SP_Points>',
        ].join('\n'),
      );
      expect(await exported('SFERA_JP_B.xml')).toBe(joinStartTags(BOUNDARY_JP));
    });

    it('moves a Service Point with its TimingPoint, constraint and TAF_TAP_Location, and leaves the rest', async () => {
      expect(store.moveSegmentBoundary(1, -3)).toBe(3);

      expect(placed()).toEqual([
        'SP_B tp:Aa 50',
        'SP_B sig:sA1 100',
        'SP_B sig:sA2 150',
        'SP_B sig:sB1 200',
        'SP_B tp:Bb 500',
      ]);
      const profileA = await exported('SFERA_SP_A.xml');
      expect(profileA).toContain('<Tunnel startEndQualifier="StartsEnds" startLocation="50"');
      expect(profileA).not.toContain('TP_ID="Aa"');
      expect(profileA).not.toContain('<TAF_TAP_Location');
      expect(profileA).toContain('<SP_Points>');
      const profileB = await exported('SFERA_SP_B.xml');
      expect(profileB).toContain('<TimingPoint TP_ID="Aa" location="50">');
      expect(profileB).toContain(
        '<TAF_TAP_Location startEndQualifier="StartsEnds" startLocation="50" endLocation="50">',
      );
      const journey = await exported('SFERA_JP_B.xml');
      expect(journey.indexOf('TP_ID="Aa"')).toBeGreaterThan(journey.indexOf('SP_ID="SP_B"'));
      expect(journey.indexOf('TP_ID="Aa"')).toBeLessThan(journey.indexOf('TP_ID="Bb"'));
    });

    it('moves the first cards down to the previous SegmentProfile, spread over its end', async () => {
      expect(store.moveSegmentBoundary(1, 2)).toBe(2);

      expect(placed()).toEqual([
        'SP_A tp:Aa 100',
        'SP_A sig:sA1 300',
        'SP_A sig:sA2 400',
        'SP_A sig:sB1 600',
        'SP_A tp:Bb 800',
      ]);
      const profileA = await exported('SFERA_SP_A.xml');
      expect(profileA).toContain(
        ['        </TimingPoint>', '        <TimingPoint TP_ID="Bb" location="800">'].join('\n'),
      );
      expect(profileA).toContain(
        [
          '        </Signal>',
          '',
          '        <Signal>',
          '            <Signal_ID signal_ID_Physical="sB1" location="600"/>',
          '        </Signal>',
          '    </SP_Points>',
        ].join('\n'),
      );
      const journey = await exported('SFERA_JP_B.xml');
      expect(journey.indexOf('TP_ID="Bb"')).toBeLessThan(journey.indexOf('SP_ID="SP_B"'));
      expect(journey).toContain('TP_StopSkipPass="Passing_Point"');
    });

    it('moves the cards into an empty SegmentProfile, spread over its whole length', async () => {
      expect(store.moveSegmentBoundary(2, -2)).toBe(2);

      expect(placed()).toEqual([
        'SP_A tp:Aa 100',
        'SP_A sig:sA1 300',
        'SP_A sig:sA2 400',
        'SP_EMPTY sig:sB1 200',
        'SP_EMPTY tp:Bb 400',
      ]);
      const empty = await exported('SFERA_SP_EMPTY.xml');
      expect(empty).toContain('<TimingPoint TP_ID="Bb" location="400">');
      expect(empty).toContain('<Signal_ID signal_ID_Physical="sB1" location="200"/>');
      expect(await exported('SFERA_SP_B.xml')).not.toContain('<TimingPoint');
    });

    it('moves only the cards a SegmentProfile has', () => {
      expect(store.moveSegmentBoundary(1, 9)).toBe(2);
      expect(store.moveSegmentBoundary(2, 0)).toBe(0);
    });

    it('refuses the first Segment boundary and an unknown one, and changes nothing', async () => {
      const before = placed();

      expect(store.moveSegmentBoundary(0, 1)).toBe(0);
      expect(store.moveSegmentBoundary(7, -1)).toBe(0);

      expect(placed()).toEqual(before);
      expect(store.reviewFiles().every((file) => !file.changed)).toBe(true);
    });

    it('refuses a Segment boundary next to a SegmentProfile that was not uploaded', async () => {
      await store.upload([
        new File(
          [
            BOUNDARY_JP.replace(
              '<SegmentProfileReference SP_ID="SP_EMPTY"',
              '<SegmentProfileReference SP_ID="SP_GONE" SP_VersionMajor="1" SP_VersionMinor="0"/>\n    <SegmentProfileReference SP_ID="SP_EMPTY"',
            ),
          ],
          'SFERA_JP_B.xml',
        ),
        new File([BOUNDARY_SP_A], 'SFERA_SP_A.xml'),
        new File([BOUNDARY_SP_B], 'SFERA_SP_B.xml'),
        new File([BOUNDARY_SP_EMPTY], 'SFERA_SP_EMPTY.xml'),
      ]);

      expect(store.moveSegmentBoundary(2, -1)).toBe(0);
      expect(store.moveSegmentBoundary(3, -1)).toBe(0);
      expect(store.reviewFiles().every((file) => !file.changed)).toBe(true);
    });
  });

  describe('editing a Signal', () => {
    beforeEach(() => store.upload([JP, SP_LONG, SP_SHORT, TC]));

    it('sets the Signal name, and adds the physical characteristics when they are missing', async () => {
      store.setSignalName('sig:S3', 'E240');

      expect(signal('sig:S3').signalName).toBe('E240');
      expect(await exported('SFERA_SP_LONG.xml')).toContain(
        [
          '            <SignalFunction>entry</SignalFunction>',
          '            <SignalPhysicalCharacteristics visualIdentifier="E240"/>',
          '        </Signal>',
        ].join('\n'),
      );
    });

    it('removes the Signal name when it is cleared', () => {
      store.setSignalName('sig:S2', '');

      expect(signal('sig:S2').signalName).toBeUndefined();
    });

    it('replaces the functions in the position the XSD requires', async () => {
      store.setSignalFunctions('sig:S2', ['entry', 'exit']);

      expect(signal('sig:S2').functions).toEqual(['entry', 'exit']);
      expect(await exported('SFERA_SP_LONG.xml')).toContain(
        [
          '            <Signal_ID signal_ID_Physical="S2" location="240000"/>',
          '            <SignalFunction>entry</SignalFunction>',
          '            <SignalFunction>exit</SignalFunction>',
          '            <SignalPhysicalCharacteristics visualIdentifier="B240"/>',
        ].join('\n'),
      );
    });

    it('removes every function', async () => {
      store.setSignalFunctions('sig:S1#2', []);

      expect(signal('sig:S1#2').functions).toEqual([]);
      expect(await exported('SFERA_SP_SHORT.xml')).not.toContain('SignalFunction');
    });
  });

  describe('adding a JourneyPoint', () => {
    beforeEach(() => store.upload([JP, SP_LONG, SP_SHORT, TC]));

    const neudorf = {
      kind: 'servicePoint',
      name: 'Neudorf',
      abbreviation: 'ND',
      countryCode: 'CH',
      primaryLocationCode: '00003',
      stopSkipPass: 'Passing_Point',
    } as const;

    function addedKey(result: AddResult): string {
      if (!result.ok) {
        throw new Error(`Refused: ${result.refusal.reason}`);
      }
      return result.key;
    }

    it('previews the SegmentProfile and location of a gap', () => {
      expect(store.previewAdd(3)).toEqual({ segmentProfileId: 'SP_LONG', location: 180000 });
      expect(store.previewAdd(8)).toEqual({ segmentProfileId: 'SP_SHORT', location: 900 });
    });

    it('adds a Service Point to the SegmentProfile and the JourneyProfile at the midpoint of the gap', async () => {
      const key = addedKey(store.addJourneyPoint(neudorf, 3));
      const id = key.replace('tp:', '');

      expect(id).toMatch(/^TP_[A-Za-z0-9]{20}$/);
      expect(store.journeyPoints()[3]).toMatchObject({
        key,
        segmentProfileId: 'SP_LONG',
        location: 180000,
        name: 'Neudorf',
        abbreviation: 'ND',
        countryCode: 'CH',
        primaryLocationCode: '00003',
        stopSkipPass: 'Passing_Point',
      });
      const segmentProfile = await exported('SFERA_SP_LONG.xml');
      expect(segmentProfile).toContain(
        [
          '                <teltsi_LocationPrimaryCode>00001</teltsi_LocationPrimaryCode>',
          '            </TAF_TAP_LocationReference>',
          '        </TimingPoint>',
          '',
          `        <TimingPoint TP_ID="${id}" location="180000">`,
          '            <TAF_TAP_LocationReference>',
          '                <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>',
          '                <teltsi_LocationPrimaryCode>00003</teltsi_LocationPrimaryCode>',
          '            </TAF_TAP_LocationReference>',
          '        </TimingPoint>',
          '',
          '        <Signal>',
        ].join('\n'),
      );
      expect(segmentProfile).toContain(
        [
          '        </TAF_TAP_Location>',
          '',
          '        <TAF_TAP_Location startEndQualifier="StartsEnds" startLocation="180000" endLocation="180000" TAF_TAP_location_abbreviation="ND">',
          '            <TAF_TAP_LocationIdent>',
          '                <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>',
          '                <teltsi_LocationPrimaryCode>00003</teltsi_LocationPrimaryCode>',
          '                <teltsi_PrimaryLocationName>Neudorf</teltsi_PrimaryLocationName>',
          '            </TAF_TAP_LocationIdent>',
          '        </TAF_TAP_Location>',
          '    </SP_Areas>',
        ].join('\n'),
      );
      expect(await exported('SFERA_JP_TEST.xml')).toContain(
        [
          '                <TP_ID_Reference TP_ID="Ghost"/>',
          '            </TimingPointReference>',
          '        </TimingPointConstraints>',
          '',
          '        <TimingPointConstraints TP_StopSkipPass="Passing_Point">',
          '            <TimingPointReference>',
          `                <TP_ID_Reference TP_ID="${id}"/>`,
          '            </TimingPointReference>',
          '        </TimingPointConstraints>',
          '',
          '        <TrainCharacteristicsRef',
        ].join('\n'),
      );
    });

    it('puts a constraint before the constraints of later TimingPoints', async () => {
      const id = addedKey(store.addJourneyPoint(neudorf, 2)).replace('tp:', '');

      expect(store.journeyPoints()[2]).toMatchObject({ location: 60000 });
      expect(await exported('SFERA_JP_TEST.xml')).toMatch(
        new RegExp(`TP_ID="Alpwil"[\\s\\S]*TP_ID="${id}"[\\s\\S]*TP_ID="Bachtal"`),
      );
    });

    it('adds a Signal to the SegmentProfile only', async () => {
      const journeyProfile = await exported('SFERA_JP_TEST.xml');

      const key = addedKey(
        store.addJourneyPoint(
          { kind: 'signal', signalName: 'D400', functions: ['block', 'entry'] },
          6,
        ),
      );
      const id = key.replace('sig:', '');

      expect(id).toMatch(/^SIG_[A-Za-z0-9]{20}$/);
      expect(signal(key)).toMatchObject({
        segmentProfileId: 'SP_SHORT',
        location: 400,
        signalName: 'D400',
        functions: ['block', 'entry'],
      });
      expect(await exported('SFERA_SP_SHORT.xml')).toContain(
        [
          '            <SignalPhysicalCharacteristics visualIdentifier="C300"/>',
          '        </Signal>',
          '',
          '        <Signal>',
          `            <Signal_ID signal_ID_Physical="${id}" location="400"/>`,
          '            <SignalFunction>block</SignalFunction>',
          '            <SignalFunction>entry</SignalFunction>',
          '            <SignalPhysicalCharacteristics visualIdentifier="D400"/>',
          '        </Signal>',
          '    </SP_Points>',
        ].join('\n'),
      );
      expect(await exported('SFERA_JP_TEST.xml')).toBe(journeyProfile);
    });

    it('leaves out the Signal name and the abbreviation when they are blank', async () => {
      store.addJourneyPoint({ kind: 'signal', signalName: ' ', functions: [] }, 6);
      store.addJourneyPoint({ ...neudorf, abbreviation: '', name: '' }, 3);

      const segmentProfiles =
        (await exported('SFERA_SP_SHORT.xml')) + (await exported('SFERA_SP_LONG.xml'));
      expect(segmentProfiles).not.toContain('visualIdentifier=""');
      expect(segmentProfiles).toContain(
        'startLocation="180000" endLocation="180000">\n            <TAF_TAP_LocationIdent>',
      );
      expect(segmentProfiles).not.toContain('<teltsi_PrimaryLocationName></');
    });

    it('suggests the lowest CH primary location code that is not in use', () => {
      expect(store.suggestedPrimaryLocationCode()).toBe('00003');

      store.addJourneyPoint(neudorf, 3);

      expect(store.suggestedPrimaryLocationCode()).toBe('00004');
    });

    it('refuses a location code in use, and changes nothing', async () => {
      const before = await exported('SFERA_SP_LONG.xml');

      expect(store.addJourneyPoint({ ...neudorf, primaryLocationCode: '00002' }, 3)).toEqual({
        ok: false,
        refusal: { reason: 'locationCodeInUse', usedBy: 'Bachtal' },
      });
      expect(store.addJourneyPoint({ ...neudorf, primaryLocationCode: ' 00099 ' }, 3)).toEqual({
        ok: false,
        refusal: { reason: 'locationCodeInUse', usedBy: 'Chilchberg' },
      });
      expect(store.addJourneyPoint({ ...neudorf, countryCode: ' ' }, 3)).toEqual({
        ok: false,
        refusal: { reason: 'locationCodeIncomplete' },
      });
      expect(store.journeyPoints()).toHaveLength(8);
      expect(await exported('SFERA_SP_LONG.xml')).toBe(before);
    });

    it('adds the first JourneyPoint in the middle of the first SegmentProfile', async () => {
      await store.upload([
        new File(
          [
            '<JourneyProfile>\n    <SegmentProfileReference SP_ID="SP_EMPTY" SP_VersionMajor="1" SP_VersionMinor="0"/>\n</JourneyProfile>\n',
          ],
          'JP.xml',
        ),
        new File(
          [
            '<SegmentProfile SP_ID="SP_EMPTY" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="1000">\n    <SP_Zone>\n        <IM_ID>1285</IM_ID>\n    </SP_Zone>\n</SegmentProfile>\n',
          ],
          'SP.xml',
        ),
      ]);

      const id = addedKey(store.addJourneyPoint(neudorf, 0)).replace('tp:', '');

      expect(store.journeyPoints()).toMatchObject([{ location: 500, name: 'Neudorf' }]);
      expect(await exported('SP.xml')).toContain(
        [
          '    </SP_Zone>',
          '    <SP_Points>',
          `        <TimingPoint TP_ID="${id}" location="500">`,
        ].join('\n'),
      );
      expect(await exported('SP.xml')).toContain(
        ['        </TimingPoint>', '    </SP_Points>', '    <SP_Areas>'].join('\n'),
      );
      expect(await exported('JP.xml')).toContain(
        [
          '    <SegmentProfileReference SP_ID="SP_EMPTY" SP_VersionMajor="1" SP_VersionMinor="0">',
          '        <TimingPointConstraints TP_StopSkipPass="Passing_Point">',
        ].join('\n'),
      );
    });

    it('refuses the first JourneyPoint when the first SegmentProfile has no valid SP_Length', async () => {
      const segmentProfile = (id: string, length: string) =>
        new File(
          [`<SegmentProfile SP_ID="${id}" SP_VersionMajor="1" SP_VersionMinor="0"${length}/>`],
          `${id}.xml`,
        );
      await store.upload([
        new File(
          [
            '<JourneyProfile><SegmentProfileReference SP_ID="SP_A" SP_VersionMajor="1" SP_VersionMinor="0"/><SegmentProfileReference SP_ID="SP_B" SP_VersionMajor="1" SP_VersionMinor="0"/></JourneyProfile>',
          ],
          'JP.xml',
        ),
        segmentProfile('SP_A', ''),
        segmentProfile('SP_B', ' SP_Length="1000"'),
      ]);

      expect(store.previewAdd(0)).toBeUndefined();
      expect(store.addJourneyPoint(neudorf, 0)).toEqual({
        ok: false,
        refusal: { reason: 'noPlace' },
      });
      expect(store.journeyPoints()).toEqual([]);
    });
  });

  describe('review', () => {
    it('lists every file in upload order as unchanged right after the upload', async () => {
      await store.upload([SP_SHORT, TC, JP, SP_LONG]);

      expect(store.reviewFiles()).toEqual([
        {
          key: '0',
          fileName: 'SFERA_SP_SHORT.xml',
          root: 'SegmentProfile',
          inserted: false,
          changed: false,
        },
        {
          key: '1',
          fileName: 'SFERA_TC_TEST.xml',
          root: 'TrainCharacteristics',
          inserted: false,
          changed: false,
        },
        {
          key: '2',
          fileName: 'SFERA_JP_TEST.xml',
          root: 'JourneyProfile',
          inserted: false,
          changed: false,
        },
        {
          key: '3',
          fileName: 'SFERA_SP_LONG.xml',
          root: 'SegmentProfile',
          inserted: false,
          changed: false,
        },
      ]);
    });

    it('marks only the files that an edit changed', async () => {
      await store.upload([JP, SP_LONG, SP_SHORT, TC]);

      store.setServicePointName('tp:Alpwil', 'Alpwil Dorf');

      expect(store.reviewFiles().map(({ fileName, changed }) => [fileName, changed])).toEqual([
        ['SFERA_JP_TEST.xml', false],
        ['SFERA_SP_LONG.xml', true],
        ['SFERA_SP_SHORT.xml', false],
        ['SFERA_TC_TEST.xml', false],
      ]);
    });

    it('marks a file that an edit changed back as unchanged', async () => {
      await store.upload([JP, SP_LONG, SP_SHORT, TC]);

      store.setServicePointName('tp:Alpwil', 'Alpwil Dorf');
      store.setServicePointName('tp:Alpwil', 'Alpwil');

      expect(store.reviewFiles().every((file) => !file.changed)).toBe(true);
    });

    it('does not count the start tags that the DOM joins into one line as a change', async () => {
      const split = new File(
        ['<SegmentProfile\n    SP_ID="SP_X"\n    SP_VersionMajor="1"/>\n'],
        'split.xml',
      );

      await store.upload([split]);

      expect(store.reviewFiles()[0].changed).toBe(false);
      expect(store.reviewTexts('0')?.before).toBe(
        '<SegmentProfile SP_ID="SP_X" SP_VersionMajor="1"/>\n',
      );
    });

    it('gives the text before the edits and the text as exported', async () => {
      await store.upload([JP, SP_LONG, SP_SHORT, TC]);

      store.setServicePointName('tp:Alpwil', 'Alpwil Dorf');

      const texts = store.reviewTexts('1');
      expect(texts?.before).toContain('<teltsi_PrimaryLocationName>Alpwil</');
      expect(texts?.after).toContain('<teltsi_PrimaryLocationName>Alpwil Dorf</');
      expect(texts?.after).toBe(await exported('SFERA_SP_LONG.xml'));
      expect(store.reviewTexts('9')).toBeUndefined();
    });

    it('reports a problem that an edit introduced, with its line in the exported file', async () => {
      await store.upload([JP, SP_LONG, SP_SHORT, TC]);
      const baseline = await store.lintJourney();
      // The fixture journey references SP_MISSING on purpose; nothing else is wrong yet.
      expect([...baseline.values()].flat().map((problem) => problem.ruleId)).toEqual([
        'segment-profile-reference-match',
      ]);

      store.setLocationCode('tp:Alpwil', { countryCode: 'CH', primaryLocationCode: 'TOOLONGCODE' });

      const problems = await store.lintJourney();
      expect([...problems.keys()]).toEqual(['0', '1', '2', '3']);
      expect(problems.get('0')).toEqual(baseline.get('0'));
      const found = problems.get('1') ?? [];
      expect(found.length).toBeGreaterThan(0);
      const exportedLines = (await exported('SFERA_SP_LONG.xml')).split('\n');
      for (const problem of found) {
        expect(problem).toMatchObject({ ruleId: 'schema-validation', severity: 'error' });
        expect(problem.hint).toBeTruthy();
        expect(exportedLines[problem.line - 1]).toContain('TOOLONGCODE');
      }
      expect(found.map((problem) => problem.line)).toEqual(
        found.map((problem) => problem.line).sort((x, y) => x - y),
      );
    });

    it('lints a file that is not valid SFERA and names the line', async () => {
      await store.upload([
        new File(['<TrainCharacteristics>\n  <Unknown/>\n</TrainCharacteristics>\n'], 'tc.xml'),
        JP,
      ]);

      const problems = (await store.lintJourney()).get('0') ?? [];

      expect(problems.length).toBeGreaterThan(0);
      expect(problems[0]).toMatchObject({ ruleId: 'schema-validation', severity: 'error' });
      expect(problems[0].line).toBeGreaterThanOrEqual(1);
      expect(problems[0].path).toBeTruthy();
    });

    it('lints two files that share a file name', async () => {
      const twin = () =>
        new File(['<TrainCharacteristics><Unknown/></TrainCharacteristics>'], 'same.xml');
      await store.upload([twin(), twin()]);

      const problems = await store.lintJourney();

      expect(problems.get('0')?.length).toBeGreaterThan(0);
      expect(problems.get('1')?.length).toBeGreaterThan(0);
    });

    it('lints the file with a special character as UTF-8', async () => {
      await store.upload([JP, SP_LONG, SP_SHORT, TC]);
      store.setServicePointName('tp:Alpwil', 'Zürich Höngg');

      const problems = await store.lintJourney();

      expect(problems.get('1')?.some((problem) => problem.ruleId === 'well-formedness')).toBe(
        false,
      );
    });
  });

  describe('deleting a JourneyPoint', () => {
    beforeEach(() => store.upload([JP, SP_LONG, SP_SHORT, TC]));

    function keys(): string[] {
      return store.journeyPoints().map((candidate) => candidate.key);
    }

    it('keeps a TAF_TAP_Location that a TimingPoint in another SegmentProfile still uses', async () => {
      expect(store.previewDelete('tp:Bachtal#2')).toEqual({
        keptLocation: {
          countryCode: 'CH',
          primaryLocationCode: '00002',
          usedBy: { timingPointId: 'Bachtal', segmentProfileId: 'SP_LONG' },
        },
      });

      store.deleteJourneyPoint('tp:Bachtal#2');

      expect(keys()).toEqual([
        'tp:Alpwil',
        'sig:S1',
        'tp:Bachtal',
        'sig:S2',
        'sig:S3',
        'sig:S1#2',
        'tp:Chilchberg',
      ]);
      expect(servicePoint('tp:Bachtal')).toMatchObject({
        tafTapLocationFound: true,
        name: 'Bachtal',
      });
      const segmentProfile = await exported('SFERA_SP_SHORT.xml');
      expect(segmentProfile).not.toContain('TP_ID="Bachtal"');
      expect(segmentProfile).toContain(
        '<teltsi_PrimaryLocationName>Bachtal</teltsi_PrimaryLocationName>',
      );
      expect(segmentProfile).toContain(
        ['    <SP_Points>', '', '        <TimingPoint TP_ID="Chilchberg" location="800">'].join(
          '\n',
        ),
      );
      const journeyProfile = await exported('SFERA_JP_TEST.xml');
      expect(journeyProfile).toContain(
        [
          '            <IM_ID>1285</IM_ID>',
          '        </SP_Zone>',
          '',
          '        <TimingPointConstraints TP_StopSkipPass="Stopping_Point">',
          '            <TimingPointReference>',
          '                <TP_ID_Reference TP_ID="Chilchberg"/>',
        ].join('\n'),
      );
      expect(journeyProfile).not.toContain('Skipped_Stopping_Point');
      expect(journeyProfile).toContain('<TP_ID_Reference TP_ID="Bachtal"/>');
    });

    it('removes the TAF_TAP_Location when no other TimingPoint refers to it', async () => {
      store.deleteJourneyPoint('tp:Bachtal#2');
      expect(store.previewDelete('tp:Bachtal')).toEqual({});

      store.deleteJourneyPoint('tp:Bachtal');

      expect(keys()).toEqual([
        'tp:Alpwil',
        'sig:S1',
        'sig:S2',
        'sig:S3',
        'sig:S1#2',
        'tp:Chilchberg',
      ]);
      expect(await exported('SFERA_SP_SHORT.xml')).toContain(
        ['    <SP_Areas>', '    </SP_Areas>'].join('\n'),
      );
      expect(await exported('SFERA_SP_LONG.xml')).not.toContain('TP_ID="Bachtal"');
      expect(await exported('SFERA_JP_TEST.xml')).not.toContain('TP_ID="Bachtal"');
    });

    it('keeps a TAF_TAP_Location that a TimingPoint without a constraint still uses', async () => {
      expect(store.previewDelete('tp:Alpwil')).toEqual({
        keptLocation: {
          countryCode: 'CH',
          primaryLocationCode: '00001',
          usedBy: { timingPointId: 'Gleisdreieck', segmentProfileId: 'SP_LONG' },
        },
      });

      store.deleteJourneyPoint('tp:Alpwil');

      const segmentProfile = await exported('SFERA_SP_LONG.xml');
      expect(segmentProfile).not.toContain('TP_ID="Alpwil"');
      expect(segmentProfile).toContain(
        '<teltsi_PrimaryLocationName>Alpwil</teltsi_PrimaryLocationName>',
      );
      expect(segmentProfile).toContain('TP_ID="Gleisdreieck"');
    });

    it('removes only the constraint of the card when another card constrains the same TimingPoint', async () => {
      await store.upload([
        new File(
          [
            journeyProfile.replace(
              '        <TimingPointConstraints TP_StopSkipPass="Passing_Point">',
              [
                '        <TimingPointConstraints TP_StopSkipPass="Passing_Point">',
                '            <TimingPointReference>',
                '                <TP_ID_Reference TP_ID="Alpwil"/>',
                '            </TimingPointReference>',
                '        </TimingPointConstraints>',
                '',
                '        <TimingPointConstraints TP_StopSkipPass="Passing_Point">',
              ].join('\n'),
            ),
          ],
          'SFERA_JP_TEST.xml',
        ),
        SP_LONG,
        SP_SHORT,
      ]);
      expect(servicePoint('tp:Alpwil#2').stopSkipPass).toBe('Passing_Point');
      expect(store.previewDelete('tp:Alpwil#2')).toEqual({});

      store.deleteJourneyPoint('tp:Alpwil#2');

      expect(servicePoint('tp:Alpwil').stopSkipPass).toBe('Stopping_Point');
      expect(keys()).not.toContain('tp:Alpwil#2');
      expect(await exported('SFERA_SP_LONG.xml')).toContain('TP_ID="Alpwil"');
      expect(await exported('SFERA_JP_TEST.xml')).toBe(joinStartTags(journeyProfile));

      store.deleteJourneyPoint('tp:Alpwil');

      expect(await exported('SFERA_SP_LONG.xml')).not.toContain('TP_ID="Alpwil"');
    });

    it('deletes a Service Point whose TAF_TAP_Location is missing', async () => {
      expect(store.previewDelete('tp:Chilchberg')).toEqual({});

      store.deleteJourneyPoint('tp:Chilchberg');

      expect(keys()).not.toContain('tp:Chilchberg');
      expect(await exported('SFERA_SP_SHORT.xml')).not.toContain('TP_ID="Chilchberg"');
      expect(await exported('SFERA_JP_TEST.xml')).not.toContain('TP_ID="Chilchberg"');
    });

    it('deletes a Signal from its SegmentProfile only', async () => {
      store.deleteJourneyPoint('sig:S2');

      expect(keys()).toEqual([
        'tp:Alpwil',
        'sig:S1',
        'tp:Bachtal',
        'sig:S3',
        'sig:S1#2',
        'tp:Bachtal#2',
        'tp:Chilchberg',
      ]);
      expect(await exported('SFERA_SP_LONG.xml')).toContain(
        [
          '            <SignalPhysicalCharacteristics visualIdentifier="A1"/>',
          '        </Signal>',
          '',
          '        <Signal>',
          '            <Signal_ID signal_ID_Physical="S3" location="240000"/>',
        ].join('\n'),
      );
      expect(await exported('SFERA_SP_SHORT.xml')).toBe(joinStartTags(shortSegment));
      expect(await exported('SFERA_JP_TEST.xml')).toBe(joinStartTags(journeyProfile));
    });

    it('keeps an emptied SP_Points', async () => {
      for (const key of ['sig:S1#2', 'tp:Bachtal#2', 'tp:Chilchberg']) {
        store.deleteJourneyPoint(key);
      }

      expect(await exported('SFERA_SP_SHORT.xml')).toContain(
        ['    <SP_Points>', '    </SP_Points>'].join('\n'),
      );
      expect(await exported('SFERA_JP_TEST.xml')).toContain(
        [
          '    <SegmentProfileReference SP_ID="SP_SHORT" SP_VersionMajor="1" SP_VersionMinor="0" SP_Direction="Nominal">',
          '        <SP_Zone>',
          '            <IM_ID>1285</IM_ID>',
          '        </SP_Zone>',
          '    </SegmentProfileReference>',
        ].join('\n'),
      );
    });

    it('changes nothing for an unknown key', async () => {
      const before = await unzip(store.exportArchive().blob);

      expect(store.previewDelete('tp:Nowhere')).toBeUndefined();
      store.deleteJourneyPoint('tp:Nowhere');

      expect(store.journeyPoints()).toHaveLength(8);
      expect(await unzip(store.exportArchive().blob)).toEqual(before);
    });
  });

  describe('inserting a SegmentProfile', () => {
    const ID = /^SP_[A-Za-z0-9]{20}$/;

    beforeEach(() => store.upload([JP, SP_LONG, SP_SHORT, TC]));

    function segmentProfileIds(): string[] {
      return store.segmentProfiles().map((segmentProfile) => segmentProfile.segmentProfileId);
    }

    it('adds an empty SegmentProfile at the chosen position', () => {
      const id = store.insertSegmentProfile(1, 500, 'Neuhof');

      expect(id).toMatch(ID);
      expect(segmentProfileIds()).toEqual(['SP_LONG', id, 'SP_MISSING', 'SP_SHORT']);
      expect(store.segmentProfiles()[1]).toEqual({
        segmentIndex: 1,
        segmentProfileId: id,
        resolved: true,
        inserted: true,
        name: 'Neuhof',
        length: 500,
      });
      expect(store.journeyPoints().map((p) => p.key)).toEqual(
        store.journeyPoints().map((p) => p.key),
      );
    });

    it('inserts above the first and below the last SegmentProfileReference', () => {
      const first = store.insertSegmentProfile(0, 100, '');
      const last = store.insertSegmentProfile(4, 100, '');

      expect(segmentProfileIds()).toEqual([first, 'SP_LONG', 'SP_MISSING', 'SP_SHORT', last]);
    });

    it('writes the SegmentProfile file and the SegmentProfileReference as the spec says', async () => {
      const id = store.insertSegmentProfile(3, 500, 'Neuhof');
      // An inserted SegmentProfile without JourneyPoints is not exported, so give it one.
      store.moveSegmentBoundary(3, -1);

      const files = await unzipExport();
      expect(Object.keys(files)).toEqual([
        'SFERA_JP_TEST.xml',
        'SFERA_SP_LONG.xml',
        'SFERA_SP_SHORT.xml',
        'SFERA_TC_TEST.xml',
        `SFERA_SP_${id}.xml`,
      ]);
      const profile = new DOMParser().parseFromString(
        files[`SFERA_SP_${id}.xml`],
        'text/xml',
      ).documentElement;
      expect(profile.localName).toBe('SegmentProfile');
      expect(
        ['SP_ID', 'SP_VersionMajor', 'SP_VersionMinor', 'SP_Length', 'SP_Name', 'SP_Status'].map(
          (name) => profile.getAttribute(name),
        ),
      ).toEqual([id, '1', '0', '500', 'Neuhof', 'Valid']);
      expect(profile.querySelector('SP_Zone > IM_ID')?.textContent).toBe('1285');
      const reference = new DOMParser()
        .parseFromString(files['SFERA_JP_TEST.xml'], 'text/xml')
        .querySelector(`SegmentProfileReference[SP_ID="${id}"]`);
      expect(
        ['SP_VersionMajor', 'SP_VersionMinor', 'SP_Direction'].map((name) =>
          reference?.getAttribute(name),
        ),
      ).toEqual(['1', '0', 'Nominal']);
      expect(reference?.querySelector('SP_Zone > IM_ID')?.textContent).toBe('1285');
    });

    it('leaves SP_Name out when the name is blank', async () => {
      const id = store.insertSegmentProfile(3, 500, '   ');
      store.moveSegmentBoundary(3, -1);

      expect(store.segmentProfiles()[3]).toMatchObject({ segmentProfileId: id, name: undefined });
      expect((await unzipExport())[`SFERA_SP_${id}.xml`]).not.toContain('SP_Name');
    });

    it('gives every SegmentProfile an SP_ID of its own', () => {
      const ids = [0, 0, 0].map(() => store.insertSegmentProfile(0, 10, ''));

      expect(new Set(ids).size).toBe(3);
    });

    it('refuses a length that is not whole metres above 0 and a position outside the Journey', () => {
      for (const [position, length] of [
        [1, 0],
        [1, -5],
        [1, 1.5],
        [1, NaN],
        [-1, 100],
        [4, 100],
        [1.5, 100],
      ]) {
        expect(store.insertSegmentProfile(position, length, 'X')).toBeUndefined();
      }

      expect(segmentProfileIds()).toEqual(['SP_LONG', 'SP_MISSING', 'SP_SHORT']);
    });

    it('inserts nothing without a JourneyProfile', async () => {
      await store.upload([SP_LONG]);

      expect(store.insertSegmentProfile(0, 100, '')).toBeUndefined();
      expect(store.journeyLoaded()).toBe(true);
      expect(store.segmentProfiles()).toEqual([]);
    });

    it('keeps the inserted SegmentProfile and its reference free of lint problems', async () => {
      store.insertSegmentProfile(3, 500, 'Neuhof');
      store.moveSegmentBoundary(3, -1);

      const problems = await store.lintJourney();

      expect([...problems.entries()].map(([key, list]) => [key, list.length])).toEqual([
        ['0', 1],
        ['1', 0],
        ['2', 0],
        ['3', 0],
        ['4', 0],
      ]);
      expect(problems.get('0')?.[0].ruleId).toBe('segment-profile-reference-match');
    });

    it('lists the inserted SegmentProfile in Review as inserted, with all its lines added', async () => {
      const id = store.insertSegmentProfile(3, 500, 'Neuhof');
      store.moveSegmentBoundary(3, -1);

      expect(
        store.reviewFiles().map(({ fileName, inserted, changed }) => [fileName, inserted, changed]),
      ).toEqual([
        ['SFERA_JP_TEST.xml', false, true],
        ['SFERA_SP_LONG.xml', false, false],
        ['SFERA_SP_SHORT.xml', false, true],
        ['SFERA_TC_TEST.xml', false, false],
        [`SFERA_SP_${id}.xml`, true, true],
      ]);
      const texts = store.reviewTexts('4');
      expect(texts?.before).toBe('');
      expect(texts?.after).toBe((await unzipExport())[`SFERA_SP_${id}.xml`]);
    });

    it('leaves an empty inserted SegmentProfile out of Review, as out of the export', () => {
      const id = store.insertSegmentProfile(3, 500, 'Neuhof');

      const files = store.reviewFiles();
      expect(files.map(({ fileName }) => fileName)).not.toContain(`SFERA_SP_${id}.xml`);
      expect(files.every(({ inserted }) => !inserted)).toBe(true);
      // The JourneyProfile exports without the reference, so it is unchanged.
      expect(files[0]).toMatchObject({ fileName: 'SFERA_JP_TEST.xml', changed: false });
      expect(store.reviewTexts('4')).toBeUndefined();
    });
  });

  describe('removing a SegmentProfile', () => {
    beforeEach(() => store.upload([JP, SP_LONG, SP_SHORT, TC]));

    function insert(position: number): string {
      const id = store.insertSegmentProfile(position, 800, 'Neuhof');
      if (!id) {
        throw new Error('No SegmentProfile inserted');
      }
      return id;
    }

    function placement(): [string, string][] {
      return store.journeyPoints().map((p) => [p.key, p.segmentProfileId]);
    }

    it('removes an empty inserted SegmentProfile and its reference', async () => {
      const before = await exported('SFERA_JP_TEST.xml');
      const id = insert(1);

      expect(store.removeSegmentProfile(id)).toBe(true);

      expect(
        store.segmentProfiles().map((segmentProfile) => segmentProfile.segmentProfileId),
      ).toEqual(['SP_LONG', 'SP_MISSING', 'SP_SHORT']);
      expect(await exported('SFERA_JP_TEST.xml')).toBe(before);
      expect(store.reviewFiles().every((file) => !file.changed)).toBe(true);
    });

    it('moves the JourneyPoints of an inserted SegmentProfile to the one above', () => {
      const id = insert(3);
      store.moveSegmentBoundary(3, -2);
      expect(placement().filter(([, sp]) => sp === id)).toHaveLength(2);

      expect(store.removeSegmentProfile(id)).toBe(true);

      expect(store.segmentProfiles()).toHaveLength(3);
      expect(placement().filter(([, sp]) => sp === 'SP_SHORT')).toHaveLength(3);
      expect(placement().some(([, sp]) => sp === id)).toBe(false);
    });

    it('moves the JourneyPoints to the SegmentProfile below when it is the first', () => {
      const id = insert(0);
      store.moveSegmentBoundary(1, 3);
      expect(placement().filter(([, sp]) => sp === id)).toHaveLength(3);
      const keys = store.journeyPoints().map((p) => p.key);

      expect(store.removeSegmentProfile(id)).toBe(true);

      expect(
        store
          .journeyPoints()
          .map((p) => p.key)
          .sort(),
      ).toEqual([...keys].sort());
      expect(placement().every(([, sp]) => sp !== id)).toBe(true);
      expect(store.journeyPoints().every((p) => p.segmentIndex === 0 || p.segmentIndex === 2)).toBe(
        true,
      );
      expect(store.segmentProfiles().map((s) => s.segmentProfileId)).toEqual([
        'SP_LONG',
        'SP_MISSING',
        'SP_SHORT',
      ]);
    });

    it('removes the SegmentProfile file from the export once removed', async () => {
      const id = insert(3);
      store.moveSegmentBoundary(3, -1);
      store.removeSegmentProfile(id);

      expect(Object.keys(await unzipExport())).toEqual([
        'SFERA_JP_TEST.xml',
        'SFERA_SP_LONG.xml',
        'SFERA_SP_SHORT.xml',
        'SFERA_TC_TEST.xml',
      ]);
      expect(await exported('SFERA_JP_TEST.xml')).not.toContain(id);
    });

    it('refuses to remove an uploaded SegmentProfile', async () => {
      const before = await unzipExport();

      expect(store.removeSegmentProfile('SP_SHORT')).toBe(false);
      expect(store.removeSegmentProfile('SP_MISSING')).toBe(false);
      expect(store.removeSegmentProfile('SP_UNKNOWN')).toBe(false);

      expect(await unzipExport()).toEqual(before);
    });

    it('removes nothing when its JourneyPoints cannot move to a SegmentProfile that was not uploaded', async () => {
      const id = insert(2);
      store.moveSegmentBoundary(3, 1);
      expect(placement().some(([, sp]) => sp === id)).toBe(true);
      const before = await unzipExport();
      const placed = placement();

      // SP_MISSING lies above it and was not uploaded, so the JourneyPoints have nowhere to go.
      expect(store.removeSegmentProfile(id)).toBe(false);

      expect(placement()).toEqual(placed);
      expect(await unzipExport()).toEqual(before);
    });

    it('removes nothing when its JourneyPoints cannot move to a SegmentProfile without a valid SP_Length', async () => {
      await store.upload([
        JP,
        new File([longSegment.replace(/ SP_Length="[^"]*"/, '')], 'SFERA_SP_LONG.xml'),
        SP_SHORT,
        TC,
      ]);
      const id = insert(1);
      store.moveSegmentBoundary(1, -1);
      expect(placement().some(([, sp]) => sp === id)).toBe(true);
      const before = await unzipExport();
      const placed = placement();

      expect(store.removeSegmentProfile(id)).toBe(false);

      expect(placement()).toEqual(placed);
      expect(await unzipExport()).toEqual(before);
    });

    it('counts a SegmentProfile as uploaded once an exported one is uploaded again', async () => {
      const id = insert(3);
      store.moveSegmentBoundary(3, -1);
      const files = await unzipExport();

      await store.upload(Object.entries(files).map(([name, text]) => new File([text], name)));

      expect(store.segmentProfiles().find((s) => s.segmentProfileId === id)).toMatchObject({
        resolved: true,
        inserted: false,
      });
      expect(store.removeSegmentProfile(id)).toBe(false);
    });
  });

  describe('exporting inserted SegmentProfiles', () => {
    const EMPTY_SP = new File(
      [
        '<SegmentProfile SP_ID="SP_UPLOADED" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="300"/>\n',
      ],
      'SFERA_SP_UPLOADED.xml',
    );
    const EMPTY_JP = new File(
      [
        '<JourneyProfile>\n    <SegmentProfileReference SP_ID="SP_UPLOADED" SP_VersionMajor="1" SP_VersionMinor="0"/>\n    <SegmentProfileReference SP_ID="SP_ABSENT" SP_VersionMajor="1" SP_VersionMinor="0"/>\n</JourneyProfile>\n',
      ],
      'SFERA_JP_EMPTY.xml',
    );

    it('leaves out an inserted SegmentProfile without JourneyPoints and its reference', async () => {
      await store.upload([JP, SP_LONG, SP_SHORT, TC]);
      const before = await unzipExport();

      const id = store.insertSegmentProfile(1, 500, 'Neuhof');

      expect(await unzipExport()).toEqual(before);
      expect(store.segmentProfiles().map((s) => s.segmentProfileId)).toContain(id);
      expect(store.reviewFiles().every((file) => !file.changed)).toBe(true);
    });

    it('exports an inserted SegmentProfile once it has a JourneyPoint, and its reference stays in place', async () => {
      await store.upload([JP, SP_LONG, SP_SHORT, TC]);
      const id = store.insertSegmentProfile(1, 500, 'Neuhof');
      store.moveSegmentBoundary(1, -1);

      const files = await unzipExport();

      expect(Object.keys(files)).toContain(`SFERA_SP_${id}.xml`);
      const references = Array.from(
        new DOMParser()
          .parseFromString(files['SFERA_JP_TEST.xml'], 'text/xml')
          .querySelectorAll('SegmentProfileReference'),
        (reference) => reference.getAttribute('SP_ID'),
      );
      expect(references).toEqual(['SP_LONG', id, 'SP_MISSING', 'SP_SHORT']);
    });

    it('exports an uploaded SegmentProfile without JourneyPoints and the reference of one not uploaded', async () => {
      await store.upload([EMPTY_JP, EMPTY_SP]);
      store.insertSegmentProfile(1, 500, '');

      const files = await unzipExport();

      expect(Object.keys(files)).toEqual(['SFERA_JP_EMPTY.xml', 'SFERA_SP_UPLOADED.xml']);
      expect(files['SFERA_JP_EMPTY.xml']).toBe(joinStartTags(await textOf(EMPTY_JP)));
      expect(store.reviewFiles().map(({ fileName, inserted }) => [fileName, inserted])).toEqual([
        ['SFERA_JP_EMPTY.xml', false],
        ['SFERA_SP_UPLOADED.xml', false],
      ]);
    });
  });

  describe('export archive', () => {
    it('is named journey.zip without a JourneyProfile', async () => {
      await store.upload([SP_LONG, TC]);

      expect(store.exportArchive().fileName).toBe('journey.zip');
    });

    it('leaves skipped files out', async () => {
      await store.upload([BROKEN, TC, MESSAGE]);

      expect(Object.keys(await unzip(store.exportArchive().blob))).toEqual(['SFERA_TC_TEST.xml']);
    });

    it('zips every uploaded file under its uploaded name, named after the JourneyProfile', async () => {
      await store.upload([SP_SHORT, TC, JP, SP_LONG]);

      const archive = store.exportArchive();

      expect(archive.fileName).toBe('SFERA_JP_TEST.zip');
      expect(Object.keys(await unzip(archive.blob))).toEqual([
        'SFERA_SP_SHORT.xml',
        'SFERA_TC_TEST.xml',
        'SFERA_JP_TEST.xml',
        'SFERA_SP_LONG.xml',
      ]);
    });

    it('gives back every untouched file with its uploaded content', async () => {
      await store.upload([JP, SP_LONG, SP_SHORT, TC]);

      expect(await unzip(store.exportArchive().blob)).toEqual({
        'SFERA_JP_TEST.xml': joinStartTags(journeyProfile),
        'SFERA_SP_LONG.xml': joinStartTags(longSegment),
        'SFERA_SP_SHORT.xml': joinStartTags(shortSegment),
        'SFERA_TC_TEST.xml': joinStartTags(trainCharacteristics),
      });
    });
  });
});

/** A DOM round trip joins start tags that span several lines into one line. */
function joinStartTags(text: string): string {
  return text.replace(/<[^>]*\n[^>]*>/g, (tag) => tag.replace(/\s*\n\s*/g, ' '));
}

function textOf(file: File): Promise<string> {
  return file.text();
}

async function unzip(blob: Blob): Promise<Record<string, string>> {
  const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  return Object.fromEntries(
    Object.entries(entries).map(([name, bytes]) => [name, strFromU8(bytes)]),
  );
}
