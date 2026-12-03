import { TestBed } from '@angular/core/testing';
import { strFromU8, unzipSync } from 'fflate/browser';
import journeyProfile from './fixtures/SFERA_JP_TEST.xml' with { loader: 'text' };
import longSegment from './fixtures/SFERA_SP_LONG.xml' with { loader: 'text' };
import shortSegment from './fixtures/SFERA_SP_SHORT.xml' with { loader: 'text' };
import trainCharacteristics from './fixtures/SFERA_TC_TEST.xml' with { loader: 'text' };
import notWellFormed from './fixtures/not-well-formed.xml' with { loader: 'text' };
import unsupportedRoot from './fixtures/unsupported-root.xml' with { loader: 'text' };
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

  describe('rows', () => {
    it('lists the Service Points and Signals of the Journey in journey order', async () => {
      await store.upload([SP_SHORT, TC, JP, SP_LONG]);

      expect(store.rows()).toEqual([
        {
          kind: 'servicePoint',
          key: 'tp:Alpwil',
          segmentIndex: 0,
          segmentProfileId: 'SP_LONG',
          location: 0,
          documentOrder: 0,
          timingPointId: 'Alpwil',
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
          name: undefined,
          abbreviation: undefined,
          countryCode: undefined,
          primaryLocationCode: undefined,
          stopSkipPass: 'Stopping_Point',
        },
      ]);
    });
  });

  describe('upload', () => {
    it('holds no Journey before the first upload', () => {
      expect(store.journeyLoaded()).toBe(false);
      expect(store.rows()).toEqual([]);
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
      expect(store.rows().map((row) => row.key)).toEqual([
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

    it('shows no rows without a JourneyProfile', async () => {
      await store.upload([SP_LONG, SP_SHORT, TC]);

      expect(store.journeyLoaded()).toBe(true);
      expect(store.rows()).toEqual([]);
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

async function unzip(blob: Blob): Promise<Record<string, string>> {
  const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  return Object.fromEntries(
    Object.entries(entries).map(([name, bytes]) => [name, strFromU8(bytes)]),
  );
}
