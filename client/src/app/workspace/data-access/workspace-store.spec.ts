import { TestBed } from '@angular/core/testing';
import { strFromU8, unzipSync } from 'fflate/browser';
import kaltbrunnJourneyProfile from './fixtures/SFERA_JP_KALTBRUNN.xml' with { loader: 'text' };
import journeyProfile from './fixtures/SFERA_JP_TEST.xml' with { loader: 'text' };
import kaltbrunnSegment from './fixtures/SFERA_SP_KALTBRUNN.xml' with { loader: 'text' };
import longSegment from './fixtures/SFERA_SP_LONG.xml' with { loader: 'text' };
import shortSegment from './fixtures/SFERA_SP_SHORT.xml' with { loader: 'text' };
import trainCharacteristics from './fixtures/SFERA_TC_TEST.xml' with { loader: 'text' };
import notWellFormed from './fixtures/not-well-formed.xml' with { loader: 'text' };
import unsupportedRoot from './fixtures/unsupported-root.xml' with { loader: 'text' };
import type {
  JourneyFileRoot,
  JourneyFileRow,
  NewJourneyFiles,
  JourneyPoint,
  ServicePoint,
  Signal,
  StatedTime,
} from '../domain';
import type { AddResult } from './journey-add';
import type { LintResult } from './review';
import { WorkspaceStore } from './workspace-store';

const JP = new File([journeyProfile], 'SFERA_JP_TEST.xml');
const SP_LONG = new File([longSegment], 'SFERA_SP_LONG.xml');
const SP_SHORT = new File([shortSegment], 'SFERA_SP_SHORT.xml');
const TC = new File([trainCharacteristics], 'SFERA_TC_TEST.xml');
const JP_KALTBRUNN = new File([kaltbrunnJourneyProfile], 'SFERA_JP_KALTBRUNN.xml');
const SP_KALTBRUNN = new File([kaltbrunnSegment], 'SFERA_SP_KALTBRUNN.xml');
const BROKEN = new File([notWellFormed], 'not-well-formed.xml');
const MESSAGE = new File([unsupportedRoot], 'unsupported-root.xml');

/**
 * The rule ids that lint reports on the fixture Journey file set, in the order of their lines. Its
 * JourneyProfile constrains the TimingPoint Ghost, which SP_LONG does not have, and references
 * SP_MISSING.
 */
/** A time of the file that is a date and time, as the store projects it. */
function utc(text: string): StatedTime {
  return { text, instant: Date.parse(text) };
}

const FIXTURE_RULE_IDS = ['timing-point-constraints-match', 'segment-profile-reference-match'];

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

  async function exported(fileName: string): Promise<string> {
    return (await unzip(store.exportArchive().blob))[fileName];
  }

  /** Stages the files as one upload and confirms it. */
  async function upload(files: readonly File[]): Promise<void> {
    await store.stageUpload(files);
    await store.confirmUpload();
  }

  /** The operational train number in the JourneyProfile of the Journey. */
  function trainNumber(): string | undefined {
    const file = store.reviewFiles().find(({ root }) => root === 'JourneyProfile');
    const text = file && store.journeyFileText(file.fileName);
    return /<teltsi_OperationalTrainNumber>(.*?)</.exec(text ?? '')?.[1];
  }

  /** The row of a BareSourceFile that entered the Journey file set without replacing another. */
  function bareRow(
    file: File,
    root: JourneyFileRoot,
    extra: Partial<JourneyFileRow> = {},
  ): JourneyFileRow {
    return {
      fileName: file.name,
      root,
      sourceFile: file.name,
      diagnostics: { errors: 0, warnings: 0 },
      ...extra,
    };
  }

  describe('JourneyPoints', () => {
    it('lists the ServicePoints and Signals of the Journey in JourneyOrder', async () => {
      await upload([SP_SHORT, TC, JP, SP_LONG]);

      expect(store.journeyPoints()).toEqual([
        {
          kind: 'servicePoint',
          key: 'tp:SP_LONG/Alpwil',
          segmentIndex: 0,
          segmentProfileId: 'SP_LONG',
          location: 0,
          documentOrder: 0,
          kilometreReferences: [12.4],
          timingPointId: 'Alpwil',
          tafTapLocationFound: true,
          name: 'Alpwil',
          abbreviation: 'AW',
          countryCode: 'CH',
          primaryLocationCode: '00001',
          stopSkipPass: 'Stopping_Point',
          times: { arrival: utc('2026-12-03T08:00:00Z'), departure: utc('2026-12-03T08:01:00Z') },
        },
        {
          kind: 'signal',
          key: 'sig:SP_LONG/S1',
          segmentIndex: 0,
          segmentProfileId: 'SP_LONG',
          location: 0,
          documentOrder: 3,
          kilometreReferences: [12.4],
          signalName: 'A1',
          functions: ['exit'],
        },
        {
          kind: 'servicePoint',
          key: 'tp:SP_LONG/Bachtal',
          segmentIndex: 0,
          segmentProfileId: 'SP_LONG',
          location: 120000,
          documentOrder: 1,
          kilometreReferences: [],
          timingPointId: 'Bachtal',
          tafTapLocationFound: false,
          name: undefined,
          abbreviation: undefined,
          countryCode: 'CH',
          primaryLocationCode: '00002',
          stopSkipPass: 'Passing_Point',
          times: {},
        },
        {
          kind: 'signal',
          key: 'sig:SP_LONG/S2',
          segmentIndex: 0,
          segmentProfileId: 'SP_LONG',
          location: 240000,
          documentOrder: 4,
          kilometreReferences: [],
          signalName: 'B240',
          functions: ['block', 'distantOrRepeater'],
        },
        {
          kind: 'signal',
          key: 'sig:SP_LONG/S3',
          segmentIndex: 0,
          segmentProfileId: 'SP_LONG',
          location: 240000,
          documentOrder: 5,
          kilometreReferences: [],
          signalName: undefined,
          functions: ['entry'],
        },
        {
          kind: 'signal',
          key: 'sig:SP_SHORT/S1',
          segmentIndex: 2,
          segmentProfileId: 'SP_SHORT',
          location: 300,
          documentOrder: 2,
          kilometreReferences: [],
          signalName: 'C300',
          functions: ['entry'],
        },
        {
          kind: 'servicePoint',
          key: 'tp:SP_SHORT/Bachtal',
          segmentIndex: 2,
          segmentProfileId: 'SP_SHORT',
          location: 500,
          documentOrder: 0,
          kilometreReferences: [],
          timingPointId: 'Bachtal',
          tafTapLocationFound: true,
          name: 'Bachtal',
          abbreviation: 'BT',
          countryCode: 'CH',
          primaryLocationCode: '00002',
          stopSkipPass: 'Skipped_Stopping_Point',
          times: {},
        },
        {
          kind: 'servicePoint',
          key: 'tp:SP_SHORT/Chilchberg',
          segmentIndex: 2,
          segmentProfileId: 'SP_SHORT',
          location: 800,
          documentOrder: 1,
          kilometreReferences: [],
          timingPointId: 'Chilchberg',
          tafTapLocationFound: false,
          name: undefined,
          abbreviation: undefined,
          countryCode: 'CH',
          primaryLocationCode: '00099',
          stopSkipPass: 'Stopping_Point',
          times: {},
        },
      ]);
    });
  });

  describe('duplicates in one SegmentProfile', () => {
    it('shows one Row for two TimingPoints with one TP_ID, the first in document order', async () => {
      await upload([
        JP,
        new File(
          [
            longSegment.replace(
              '        <TimingPoint TP_ID="Gleisdreieck" location="130000">',
              '        <TimingPoint TP_ID="Bachtal" location="130000">',
            ),
          ],
          'SFERA_SP_LONG.xml',
        ),
        SP_SHORT,
      ]);

      const bachtal = store
        .journeyPoints()
        .filter(
          (point) =>
            point.segmentProfileId === 'SP_LONG' &&
            point.kind === 'servicePoint' &&
            point.timingPointId === 'Bachtal',
        );
      expect(bachtal).toHaveLength(1);
      expect(bachtal[0]).toMatchObject({ key: 'tp:SP_LONG/Bachtal', location: 120000 });
    });

    it('shows one Row for two Signals with one physical signal id, the first in document order', async () => {
      await upload([
        JP,
        new File(
          [longSegment.replace('signal_ID_Physical="S3"', 'signal_ID_Physical="S2"')],
          'SFERA_SP_LONG.xml',
        ),
        SP_SHORT,
      ]);

      const signals = store.journeyPoints().filter((point) => point.key === 'sig:SP_LONG/S2');
      expect(signals).toHaveLength(1);
      expect(signals[0]).toMatchObject({ signalName: 'B240', documentOrder: 4 });
      expect(store.journeyPoints().map((point) => point.key)).not.toContain('sig:SP_LONG/S3');
    });

    it('gives two Signals without a physical signal id their own Rows, keyed by position', async () => {
      await upload([
        JP,
        new File(
          [
            longSegment
              .replace(' signal_ID_Physical="S2"', '')
              .replace(' signal_ID_Physical="S3"', ''),
          ],
          'SFERA_SP_LONG.xml',
        ),
        SP_SHORT,
      ]);

      expect(
        store
          .journeyPoints()
          .filter((point) => point.kind === 'signal' && point.segmentProfileId === 'SP_LONG')
          .map((point) => point.key),
      ).toEqual(['sig:SP_LONG/S1', 'sig:SP_LONG/#4', 'sig:SP_LONG/#5']);
    });
  });

  describe('upload', () => {
    it('holds no Journey file set before the first upload', () => {
      expect(store.journeyFileSetLoaded()).toBe(false);
      expect(store.journeyPoints()).toEqual([]);
      expect(store.journeyFiles()).toEqual([]);
      expect(store.uploadPreview()).toBeUndefined();
    });

    it('gives a row per JourneyFile in the JourneyOrder, with its SourceFile and lint counts', async () => {
      await upload([SP_SHORT, TC, JP, SP_LONG]);

      expect(store.journeyFiles()).toEqual([
        bareRow(SP_SHORT, 'SegmentProfile'),
        bareRow(TC, 'TrainCharacteristics'),
        // The reference to SP_MISSING, and the constraint on Ghost.
        bareRow(JP, 'JourneyProfile', { diagnostics: { errors: 2, warnings: 0 } }),
        bareRow(SP_LONG, 'SegmentProfile'),
      ]);
      expect(trainNumber()).toBe('9901');
    });

    it('previews each SkippedFile with its reason and loads the others', async () => {
      await store.stageUpload([BROKEN, JP, MESSAGE, SP_LONG]);

      expect(store.uploadPreview()?.filter((row) => row.effect === 'skipped')).toEqual([
        {
          sourceIndex: 0,
          sourceFile: 'not-well-formed.xml',
          size: BROKEN.size,
          effect: 'skipped',
          skipReason: { kind: 'notWellFormed' },
        },
        {
          sourceIndex: 2,
          sourceFile: 'unsupported-root.xml',
          root: 'SFERA_B2G_ReplyMessage',
          size: MESSAGE.size,
          sferaVersion: '4.00',
          effect: 'skipped',
          skipReason: { kind: 'unsupportedRoot', root: 'SFERA_B2G_ReplyMessage' },
        },
      ]);

      await store.confirmUpload();

      expect(store.journeyFileSetLoaded()).toBe(true);
      expect(store.journeyPoints().map((point) => point.key)).toEqual([
        'tp:SP_LONG/Alpwil',
        'sig:SP_LONG/S1',
        'tp:SP_LONG/Bachtal',
        'sig:SP_LONG/S2',
        'sig:SP_LONG/S3',
      ]);
    });

    it('previews the SFERA version that a message states, also when it yields nothing', async () => {
      const message = new File(
        [
          '<?xml version="1.0"?>\n<SFERA_G2B_ReplyMessage>\n' +
            '  <MessageHeader SFERA_version="3.00" message_ID="M-1"/>\n' +
            '</SFERA_G2B_ReplyMessage>\n',
        ],
        'reply.xml',
      );

      await store.stageUpload([message, JP]);

      expect(store.uploadPreview()?.[0]).toEqual({
        sourceIndex: 0,
        sourceFile: 'reply.xml',
        root: 'SFERA_G2B_ReplyMessage',
        size: message.size,
        sferaVersion: '3.00',
        effect: 'skipped',
        skipReason: { kind: 'noJourneyFiles' },
      });
    });

    it('previews no SFERA version when a message states an empty one', async () => {
      const message = new File(
        ['<SFERA_G2B_ReplyMessage><MessageHeader SFERA_version=""/></SFERA_G2B_ReplyMessage>'],
        'reply.xml',
      );

      await store.stageUpload([message]);

      expect(store.uploadPreview()?.[0]).not.toHaveProperty('sferaVersion');
    });

    it('accepts a file with invalid content', async () => {
      const invalid = new File(
        ['<?xml version="1.0"?>\n<TrainCharacteristics><Unknown/></TrainCharacteristics>\n'],
        'invalid.xml',
      );

      await upload([invalid]);

      expect(store.journeyFiles().map((row) => row.fileName)).toEqual(['invalid.xml']);
      expect(store.journeyFileSetLoaded()).toBe(true);
    });

    it('lets a later JourneyProfile of the same upload replace an earlier one and keeps both TrainCharacteristics', async () => {
      const secondJourneyProfile = new File([journeyProfile], 'SFERA_JP_OTHER.xml');
      const secondTrainCharacteristics = new File(
        [trainCharacteristics.replace('TC_ID="TC_TEST"', 'TC_ID="TC_OTHER"')],
        'SFERA_TC_OTHER.xml',
      );

      await store.stageUpload([JP, TC, secondJourneyProfile, secondTrainCharacteristics]);

      expect(
        store.uploadPreview()?.map(({ fileName, effect, replacedBy }) => ({
          fileName,
          effect,
          replacedBy,
        })),
      ).toEqual([
        { fileName: 'SFERA_JP_TEST.xml', effect: 'skipped', replacedBy: 'SFERA_JP_OTHER.xml' },
        { fileName: 'SFERA_TC_TEST.xml', effect: 'new', replacedBy: undefined },
        { fileName: 'SFERA_JP_OTHER.xml', effect: 'new', replacedBy: undefined },
        { fileName: 'SFERA_TC_OTHER.xml', effect: 'new', replacedBy: undefined },
      ]);

      await store.confirmUpload();

      expect(Object.keys(await unzip(store.exportArchive().blob))).toEqual([
        'SFERA_TC_TEST.xml',
        'SFERA_JP_OTHER.xml',
        'SFERA_TC_OTHER.xml',
      ]);
    });

    it('lets the later of two equal SegmentProfiles in one upload win', async () => {
      const copy = new File([shortSegment.replace('Chilchberg', 'Chilchberg Nord')], 'copy.xml');

      await store.stageUpload([SP_SHORT, copy]);

      expect(store.uploadPreview()?.[0]).toMatchObject({
        fileName: 'SFERA_SP_SHORT.xml',
        effect: 'skipped',
        replacedBy: 'copy.xml',
      });

      await store.confirmUpload();

      expect(store.reviewFiles().map((file) => file.fileName)).toEqual(['copy.xml']);
      expect(await exported('copy.xml')).toContain('Chilchberg Nord');
    });

    it('keeps a SegmentProfile that the JourneyProfile does not reference, with the lint warning', async () => {
      const other = new File(
        [shortSegment.replace('SP_ID="SP_SHORT"', 'SP_ID="SP_OTHER"')],
        'SFERA_SP_OTHER.xml',
      );

      await upload([JP, SP_LONG, other]);

      expect(store.journeyFiles()[2]).toEqual(
        bareRow(other, 'SegmentProfile', { diagnostics: { errors: 0, warnings: 1 } }),
      );
    });

    it('counts a reference to a skipped SegmentProfile as an error of the JourneyProfile', async () => {
      const brokenLong = new File(['<SegmentProfile SP_ID="SP_LONG">'], 'SFERA_SP_LONG.xml');

      await upload([JP, brokenLong, SP_SHORT]);

      expect(store.journeyFiles()).toHaveLength(2);
      expect(store.journeyFiles()[0].diagnostics).toEqual({ errors: 2, warnings: 0 });
    });

    it('gives a diagnostic about the Journey file set as a whole as a JourneyFileSetProblem, and counts it on no file', async () => {
      await upload([TC]);

      expect(store.journeyFiles().map((row) => row.diagnostics)).toEqual([
        { errors: 0, warnings: 0 },
      ]);
      expect(store.lint().journeyFileSetProblems).toEqual([
        {
          ruleId: 'journey-profile-present',
          severity: 'warning',
          message: 'The Journey has no JourneyProfile.',
          hint: 'Add a JourneyProfile that references the SegmentProfiles of the Journey.',
        },
      ]);
    });

    it('updates the lint counts of a row after an edit', async () => {
      await upload([JP, SP_LONG, SP_SHORT, TC]);

      store.setLocationCode('tp:SP_LONG/Alpwil', {
        countryCode: 'CH',
        primaryLocationCode: 'TOOLONGCODE',
      });
      await vi.waitFor(() => expect(store.lint().status).toBe('done'));

      expect(store.journeyFiles()[1].diagnostics?.errors).toBeGreaterThan(0);
    });

    it('shows no JourneyPoints without a JourneyProfile', async () => {
      await upload([SP_LONG, SP_SHORT, TC]);

      expect(store.journeyFileSetLoaded()).toBe(true);
      expect(store.journeyPoints()).toEqual([]);
    });
  });

  describe('messages', () => {
    const replyMessage = reply(
      'reply.xml',
      journeyProfile,
      longSegment,
      shortSegment,
      trainCharacteristics,
      '<RelatedTrainInformation>\n  <OwnTrain/>\n</RelatedTrainInformation>',
      '<PositionSpeed/>',
    );

    it('gives each JourneyFile of a reply its own row under its lifted name, with the reply as SourceFile', async () => {
      await store.stageUpload([replyMessage]);

      expect(
        store.uploadPreview()?.map(({ fileName, root, sourceFile, sferaVersion, dropped }) => ({
          fileName,
          root,
          sourceFile,
          sferaVersion,
          dropped,
        })),
      ).toEqual([
        {
          fileName: 'JourneyProfile_9901_v1.xml',
          root: 'JourneyProfile',
          sourceFile: 'reply.xml',
          sferaVersion: '4.00',
          dropped: ['PositionSpeed'],
        },
        {
          fileName: 'SegmentProfile_SP_LONG_v1.0.xml',
          root: 'SegmentProfile',
          sourceFile: 'reply.xml',
          sferaVersion: '4.00',
          dropped: undefined,
        },
        {
          fileName: 'SegmentProfile_SP_SHORT_v1.0.xml',
          root: 'SegmentProfile',
          sourceFile: 'reply.xml',
          sferaVersion: '4.00',
          dropped: undefined,
        },
        {
          fileName: 'TrainCharacteristics_TC_TEST_v1.0.xml',
          root: 'TrainCharacteristics',
          sourceFile: 'reply.xml',
          sferaVersion: '4.00',
          dropped: undefined,
        },
        {
          fileName: 'reply.xml',
          root: 'RelatedTrainInformation',
          sourceFile: 'reply.xml',
          sferaVersion: '4.00',
          dropped: undefined,
        },
      ]);

      await store.confirmUpload();

      expect(store.journeyFiles().map((row) => row.sourceFile)).toEqual(Array(5).fill('reply.xml'));
      expect(store.journeyFiles().map((row) => row.diagnostics)).toEqual([
        // The reference to SP_MISSING, and the constraint on Ghost.
        { errors: 2, warnings: 0 },
        { errors: 0, warnings: 0 },
        { errors: 0, warnings: 0 },
        { errors: 0, warnings: 0 },
        // The OwnTrain lacks its content.
        { errors: 1, warnings: 0 },
      ]);
      expect(trainNumber()).toBe('9901');
      expect(store.journeyPoints().map((point) => point.key)).toContain('tp:SP_LONG/Alpwil');
    });

    it('shows no difference in Review for a lifted file that the user did not touch', async () => {
      await upload([replyMessage]);

      expect(store.reviewFiles().every((file) => !file.changed)).toBe(true);
      const texts = store.reviewTexts('SegmentProfile_SP_SHORT_v1.0.xml');
      expect(texts?.before).toBe(texts?.after);
      expect(texts?.before).toContain('xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"');
      expect(texts?.before).not.toContain('MessageHeader');
    });

    it('lists an AuxiliaryJourneyFile in Review and exports it unchanged', async () => {
      const event = new File(
        [
          '<SFERA_G2B_EventMessage>\n  <MessageHeader SFERA_version="4.00"/>\n' +
            '  <G2B_EventPayload>\n    <JourneyProfile/>\n  </G2B_EventPayload>\n' +
            '</SFERA_G2B_EventMessage>\n',
        ],
        'event.xml',
      );
      const related = new File(['<RelatedTrainInformation/>\n'], 'rti.xml');

      await upload([JP, event, related]);

      expect(store.reviewFiles()).toEqual([
        {
          key: 'SFERA_JP_TEST.xml',
          fileName: 'SFERA_JP_TEST.xml',
          root: 'JourneyProfile',
          changed: false,
        },
        { key: 'event.xml', fileName: 'event.xml', root: 'G2B_EventPayload', changed: false },
        { key: 'rti.xml', fileName: 'rti.xml', root: 'RelatedTrainInformation', changed: false },
      ]);
      expect(await unzip(store.exportArchive().blob)).toMatchObject({
        'event.xml':
          '<?xml version="1.0" encoding="UTF-8"?>\n<G2B_EventPayload>\n    <JourneyProfile/>\n  </G2B_EventPayload>\n',
        'rti.xml': '<RelatedTrainInformation/>\n',
      });
      expect(trainNumber()).toBe('9901');
    });

    it('previews a SkippedFile and an error reply, and keeps no record of them', async () => {
      const invalid = reply('invalid.xml', '<JourneyProfile JP_Status="Invalid"/>', shortSegment);
      const error = reply(
        'error.xml',
        shortSegment,
        '<G2B_MessageResponse result="ERROR"><G2B_Error errorCode="13"/></G2B_MessageResponse>',
      );

      await store.stageUpload([invalid, error]);

      expect(store.uploadPreview()).toEqual([
        {
          sourceIndex: 0,
          fileName: 'invalid.xml',
          root: 'JourneyProfile',
          sourceFile: 'invalid.xml',
          sferaVersion: '4.00',
          effect: 'skipped',
          skippedStatus: 'Invalid',
        },
        {
          sourceIndex: 1,
          sourceFile: 'error.xml',
          root: 'SFERA_G2B_ReplyMessage',
          size: error.size,
          sferaVersion: '4.00',
          effect: 'skipped',
          skipReason: { kind: 'errorReply', code: '13' },
        },
        {
          sourceIndex: 0,
          fileName: 'SegmentProfile_SP_SHORT_v1.0.xml',
          root: 'SegmentProfile',
          sourceFile: 'invalid.xml',
          size: expect.any(Number),
          sferaVersion: '4.00',
          effect: 'new',
        },
      ]);

      await store.confirmUpload();

      expect(store.journeyFiles()).toEqual([
        {
          fileName: 'SegmentProfile_SP_SHORT_v1.0.xml',
          root: 'SegmentProfile',
          sourceFile: 'invalid.xml',
          diagnostics: { errors: 0, warnings: 1 },
        },
      ]);
    });
  });

  describe('adding to the Journey file set', () => {
    it('keeps the JourneyProfile of one reply when a second reply brings the SegmentProfiles', async () => {
      await upload([reply('jp-reply.xml', journeyProfile)]);

      await upload([reply('sp-reply.xml', longSegment, shortSegment)]);

      expect(
        store.journeyFiles().map(({ fileName, sourceFile }) => [fileName, sourceFile]),
      ).toEqual([
        ['JourneyProfile_9901_v1.xml', 'jp-reply.xml'],
        ['SegmentProfile_SP_LONG_v1.0.xml', 'sp-reply.xml'],
        ['SegmentProfile_SP_SHORT_v1.0.xml', 'sp-reply.xml'],
      ]);
      expect(store.journeyPoints().map((point) => point.key)).toContain('tp:SP_LONG/Alpwil');
    });

    it('keeps both replies when they come in one upload', async () => {
      await upload([
        reply('jp-reply.xml', journeyProfile),
        reply('sp-reply.xml', longSegment, shortSegment),
      ]);

      expect(store.journeyFiles()).toHaveLength(3);
    });

    it('keeps the rows of every upload, and no record of a SkippedFile', async () => {
      await upload([JP, BROKEN]);

      await upload([SP_LONG]);

      expect(store.journeyFiles().map((row) => row.sourceFile)).toEqual([
        'SFERA_JP_TEST.xml',
        'SFERA_SP_LONG.xml',
      ]);
      expect(store.uploadPreview()).toBeUndefined();
    });

    it('adds the files of a second upload and keeps the edits of the files it does not replace', async () => {
      await upload([JP, SP_LONG]);
      store.setServicePointName('tp:SP_LONG/Alpwil', 'Alpwil Dorf');

      await upload([SP_SHORT, TC]);

      expect(store.reviewFiles().map(({ fileName, changed }) => [fileName, changed])).toEqual([
        ['SFERA_JP_TEST.xml', false],
        ['SFERA_SP_LONG.xml', true],
        ['SFERA_SP_SHORT.xml', false],
        ['SFERA_TC_TEST.xml', false],
      ]);
      expect(servicePoint('tp:SP_LONG/Alpwil').name).toBe('Alpwil Dorf');
      expect(trainNumber()).toBe('9901');
    });

    it.each([
      ['the same versions', 'SP_VersionMajor="1" SP_VersionMinor="0"', true],
      ['versions with leading zeros', 'SP_VersionMajor="01" SP_VersionMinor="00"', true],
      ['another major version', 'SP_VersionMajor="2" SP_VersionMinor="0"', false],
      ['another minor version', 'SP_VersionMajor="1" SP_VersionMinor="1"', false],
      ['no minor version against 0', 'SP_VersionMajor="1"', false],
    ])('replaces a SegmentProfile with %s: %s', async (_, versions, replaces) => {
      const other = new File(
        [shortSegment.replace('SP_VersionMajor="1" SP_VersionMinor="0"', versions)],
        'other.xml',
      );
      await upload([SP_SHORT]);

      await upload([other]);

      expect(store.reviewFiles().map((file) => file.fileName)).toEqual(
        replaces ? ['other.xml'] : ['SFERA_SP_SHORT.xml', 'other.xml'],
      );
    });

    it('keeps SP 876 in version 1 and version 2 side by side', async () => {
      const version = (major: string) =>
        new File(
          [`<SegmentProfile SP_ID="876" SP_VersionMajor="${major}" SP_VersionMinor="0"/>`],
          `sp-876-v${major}.xml`,
        );

      await upload([version('1')]);
      await upload([version('2')]);

      expect(store.reviewFiles().map((file) => file.fileName)).toEqual([
        'sp-876-v1.xml',
        'sp-876-v2.xml',
      ]);
    });

    it('replaces a TrainCharacteristics only with the same id and versions', async () => {
      const sameTc = new File([trainCharacteristics], 'tc-again.xml');
      const otherTc = new File(
        [trainCharacteristics.replace('TC_ID="TC_TEST"', 'TC_ID="TC_OTHER"')],
        'tc-other.xml',
      );
      await upload([TC]);

      await upload([sameTc, otherTc]);

      expect(store.reviewFiles().map((file) => file.fileName)).toEqual([
        'tc-again.xml',
        'tc-other.xml',
      ]);
    });

    it('lets a new JourneyProfile replace the one in the Journey file set in its place, whatever its train number', async () => {
      const other = new File(
        [journeyProfile.replace('9901', '1234').replace('JP_Version="1"', 'JP_Version="7"')],
        'jp-other.xml',
      );
      await upload([SP_LONG, JP, TC]);

      await upload([other]);

      expect(store.reviewFiles().map((file) => file.fileName)).toEqual([
        'SFERA_SP_LONG.xml',
        'jp-other.xml',
        'SFERA_TC_TEST.xml',
      ]);
      expect(trainNumber()).toBe('1234');
      expect(store.journeyFiles()[1]).toMatchObject({
        fileName: 'jp-other.xml',
        replaced: { fileName: 'SFERA_JP_TEST.xml', edited: false },
      });
    });

    it('names a replaced file that had edits, and gives the new file its own Baseline', async () => {
      await upload([JP, SP_LONG]);
      store.setServicePointName('tp:SP_LONG/Alpwil', 'Alpwil Dorf');

      await upload([new File([longSegment], 'long-again.xml')]);

      expect(store.journeyFiles()[1]).toMatchObject({
        fileName: 'long-again.xml',
        replaced: { fileName: 'SFERA_SP_LONG.xml', edited: true },
      });
      expect(servicePoint('tp:SP_LONG/Alpwil').name).toBe('Alpwil');
      expect(store.reviewFiles().map(({ fileName, changed }) => [fileName, changed])).toEqual([
        ['SFERA_JP_TEST.xml', false],
        ['long-again.xml', false],
      ]);
    });

    it('replaces an AuxiliaryJourneyFile only by its file name', async () => {
      const related = (fileName: string, train: string) =>
        new File(
          [`<RelatedTrainInformation><OwnTrain>${train}</OwnTrain></RelatedTrainInformation>`],
          fileName,
        );
      await upload([related('a.xml', '1'), related('b.xml', '2')]);

      await upload([related('a.xml', '3'), related('c.xml', '2')]);

      expect(store.reviewFiles().map((file) => file.fileName)).toEqual(['a.xml', 'b.xml', 'c.xml']);
      expect(await exported('a.xml')).toContain('<OwnTrain>3</OwnTrain>');
    });

    it('renames a JourneyFile whose name another JourneyFile already has, and notes the rename', async () => {
      const other = new File(
        [shortSegment.replace('SP_ID="SP_SHORT"', 'SP_ID="SP_OTHER"')],
        'SFERA_SP_SHORT.xml',
      );
      await upload([SP_SHORT]);

      await upload([other]);

      expect(store.reviewFiles().map((file) => file.fileName)).toEqual([
        'SFERA_SP_SHORT.xml',
        'SFERA_SP_SHORT_2.xml',
      ]);
      expect(store.journeyFiles()[1]).toMatchObject({
        fileName: 'SFERA_SP_SHORT_2.xml',
        sourceFile: 'SFERA_SP_SHORT.xml',
        renamedFrom: 'SFERA_SP_SHORT.xml',
      });
      expect(Object.keys(await unzip(store.exportArchive().blob))).toEqual([
        'SFERA_SP_SHORT.xml',
        'SFERA_SP_SHORT_2.xml',
      ]);
    });

    it('lets an AuxiliaryJourneyFile replace a renamed one by the name it was uploaded under', async () => {
      const related = (train: string) =>
        new File(
          [`<RelatedTrainInformation><OwnTrain>${train}</OwnTrain></RelatedTrainInformation>`],
          'a.xml',
        );
      await upload([new File(['<SegmentProfile SP_ID="X" SP_VersionMajor="1"/>'], 'a.xml')]);
      await upload([related('1')]);

      await upload([related('2')]);

      expect(store.reviewFiles().map((file) => file.fileName)).toEqual(['a.xml', 'a_2.xml']);
      expect(await exported('a_2.xml')).toContain('<OwnTrain>2</OwnTrain>');
    });

    it('empties the Journey file set and its edits on clear', async () => {
      await upload([JP, SP_LONG, BROKEN]);
      store.setServicePointName('tp:SP_LONG/Alpwil', 'Alpwil Dorf');

      store.clear();

      expect(store.journeyFileSetLoaded()).toBe(false);
      expect(store.journeyFiles()).toEqual([]);
      expect(store.reviewFiles()).toEqual([]);
      expect(store.journeyPoints()).toEqual([]);
      expect(trainNumber()).toBeUndefined();
      expect(store.lint()).toEqual({
        status: 'done',
        problems: new Map(),
        journeyFileSetProblems: [],
      });

      await upload([SP_LONG]);
      expect(store.reviewFiles().map(({ fileName, changed }) => [fileName, changed])).toEqual([
        ['SFERA_SP_LONG.xml', false],
      ]);
    });
  });

  describe('staged upload', () => {
    const longAgain = new File([longSegment], 'long-again.xml');

    function previewed(): (string | undefined)[][] {
      return (store.uploadPreview() ?? []).map(({ fileName, sourceFile, effect }) => [
        fileName ?? sourceFile,
        effect,
      ]);
    }

    it('changes no JourneyFile while the upload is staged', async () => {
      await upload([JP, SP_LONG]);
      store.setServicePointName('tp:SP_LONG/Alpwil', 'Alpwil Dorf');

      await store.stageUpload([SP_SHORT, longAgain]);

      expect(previewed()).toEqual([
        ['long-again.xml', 'lost'],
        ['SFERA_SP_SHORT.xml', 'new'],
      ]);
      expect(store.reviewFiles().map(({ fileName, changed }) => [fileName, changed])).toEqual([
        ['SFERA_JP_TEST.xml', false],
        ['SFERA_SP_LONG.xml', true],
      ]);
      expect(servicePoint('tp:SP_LONG/Alpwil').name).toBe('Alpwil Dorf');
    });

    it('names the JourneyFile a file would replace, and flags lost edits once that file has an edit', async () => {
      await upload([JP, SP_LONG]);
      await store.stageUpload([longAgain]);

      expect(store.uploadPreview()).toEqual([
        {
          sourceIndex: 0,
          sourceFile: 'long-again.xml',
          fileName: 'long-again.xml',
          root: 'SegmentProfile',
          size: longAgain.size,
          effect: 'replace',
          replaced: { fileName: 'SFERA_SP_LONG.xml', edited: false },
        },
      ]);

      store.setServicePointName('tp:SP_LONG/Alpwil', 'Alpwil Dorf');

      expect(store.uploadPreview()?.[0]).toMatchObject({
        effect: 'lost',
        replaced: { fileName: 'SFERA_SP_LONG.xml', edited: true },
      });
    });

    it('puts lost edits first, then skipped files, replacements and new files', async () => {
      await upload([JP, SP_LONG, TC]);
      store.setServicePointName('tp:SP_LONG/Alpwil', 'Alpwil Dorf');

      await store.stageUpload([
        SP_SHORT,
        new File([trainCharacteristics], 'tc-again.xml'),
        BROKEN,
        longAgain,
      ]);

      expect(previewed()).toEqual([
        ['long-again.xml', 'lost'],
        ['not-well-formed.xml', 'skipped'],
        ['tc-again.xml', 'replace'],
        ['SFERA_SP_SHORT.xml', 'new'],
      ]);
    });

    it('says in the preview when a file enters under another name', async () => {
      const other = new File(
        [shortSegment.replace('SP_ID="SP_SHORT"', 'SP_ID="SP_OTHER"')],
        'SFERA_SP_SHORT.xml',
      );
      await upload([SP_SHORT]);

      await store.stageUpload([other]);

      expect(store.uploadPreview()?.[0]).toMatchObject({
        fileName: 'SFERA_SP_SHORT_2.xml',
        renamedFrom: 'SFERA_SP_SHORT.xml',
        effect: 'new',
      });
    });

    it('removes a SourceFile from the upload with every JourneyFile it yields', async () => {
      await store.stageUpload([reply('reply.xml', longSegment, shortSegment), TC, BROKEN]);
      expect(previewed()).toHaveLength(4);

      store.removeFromUpload(0);

      expect(
        store.uploadPreview()?.map(({ sourceIndex, sourceFile }) => [sourceIndex, sourceFile]),
      ).toEqual([
        [1, 'not-well-formed.xml'],
        [0, 'SFERA_TC_TEST.xml'],
      ]);
    });

    it('gives on confirm the Journey file set that the preview announced, and lints it at once', async () => {
      await upload([JP, SP_LONG]);
      store.setServicePointName('tp:SP_LONG/Alpwil', 'Alpwil Dorf');
      await store.stageUpload([longAgain, SP_SHORT, BROKEN]);
      const entering = store
        .uploadPreview()
        ?.filter((row) => row.effect !== 'skipped')
        .map((row) => row.fileName);

      await store.confirmUpload();

      expect(entering).toEqual(['long-again.xml', 'SFERA_SP_SHORT.xml']);
      expect(store.uploadPreview()).toBeUndefined();
      expect(store.journeyFiles()).toEqual([
        bareRow(JP, 'JourneyProfile', { diagnostics: { errors: 2, warnings: 0 } }),
        bareRow(longAgain, 'SegmentProfile', {
          replaced: { fileName: 'SFERA_SP_LONG.xml', edited: true },
        }),
        bareRow(SP_SHORT, 'SegmentProfile'),
      ]);
      expect(servicePoint('tp:SP_LONG/Alpwil').name).toBe('Alpwil');
      expect(store.lint().status).toBe('done');
    });

    it('keeps the Journey file set as it was when the upload is discarded', async () => {
      await upload([JP, SP_LONG]);
      await store.stageUpload([longAgain, SP_SHORT]);

      store.discardUpload();
      await store.confirmUpload();

      expect(store.uploadPreview()).toBeUndefined();
      expect(store.journeyFiles().map((row) => row.fileName)).toEqual([
        'SFERA_JP_TEST.xml',
        'SFERA_SP_LONG.xml',
      ]);
    });

    it('discards the staged upload on clear', async () => {
      await upload([JP]);
      await store.stageUpload([SP_LONG]);

      store.clear();

      expect(store.uploadPreview()).toBeUndefined();
      expect(store.journeyFileSetLoaded()).toBe(false);
    });

    it('changes nothing on confirm when no file would enter the Journey file set', async () => {
      await upload([JP]);
      await store.stageUpload([BROKEN]);
      const lintJourneyFileSet = vi.spyOn(store, 'lintJourneyFileSet');

      await store.confirmUpload();

      expect(lintJourneyFileSet).not.toHaveBeenCalled();
      expect(store.uploadPreview()).toBeUndefined();
      expect(store.journeyFiles().map((row) => row.fileName)).toEqual(['SFERA_JP_TEST.xml']);
    });
  });

  describe('creating JourneyFiles', () => {
    const newSegment = { spId: 'SP_NEW', versionMajor: '0', versionMinor: '0', length: '1200' };
    const onlySegment: NewJourneyFiles = { segmentProfiles: [newSegment], imId: '0085', ruId: '' };
    const newJourneyFileSet: NewJourneyFiles = {
      journeyProfileFileName: 'JP_NEW_v0.0.xml',
      trainCharacteristicsId: 'TC_NEW',
      segmentProfiles: [newSegment],
      imId: '0085',
      ruId: '1285',
    };

    /** The SP_ID and versions of each SegmentProfileReference of the JourneyFile. */
    function references(fileName: string): (string | null)[][] {
      const xml = new DOMParser().parseFromString(
        store.journeyFileText(fileName) ?? '',
        'application/xml',
      );
      return Array.from(xml.querySelectorAll('SegmentProfileReference'), (reference) => [
        reference.getAttribute('SP_ID'),
        reference.getAttribute('SP_VersionMajor'),
        reference.getAttribute('SP_VersionMinor'),
      ]);
    }

    it('creates a Journey file set from nothing, each file with an empty Baseline and without a SourceFile', async () => {
      expect(store.createJourneyFiles(newJourneyFileSet)).toEqual({ ok: true });

      expect(
        store.reviewFiles().map(({ fileName, root, changed }) => [fileName, root, changed]),
      ).toEqual([
        ['JP_NEW_v0.0.xml', 'JourneyProfile', true],
        ['SP_NEW_v0.0.xml', 'SegmentProfile', true],
        ['TC_NEW_v0.0.xml', 'TrainCharacteristics', true],
      ]);
      const texts = store.reviewTexts('SP_NEW_v0.0.xml');
      expect(texts?.before).toBe('');
      expect(texts?.after).toContain('SP_Length="1200"');
      expect(store.journeyFiles().map((row) => row.sourceFile)).toEqual([
        undefined,
        undefined,
        undefined,
      ]);
      expect(references('JP_NEW_v0.0.xml')).toEqual([['SP_NEW', '0', '0']]);
      expect(Object.keys(await unzip(store.exportArchive().blob))).toEqual([
        'JP_NEW_v0.0.xml',
        'SP_NEW_v0.0.xml',
        'TC_NEW_v0.0.xml',
      ]);
    });

    it('lints the created files, and lint reports no error on them', async () => {
      store.createJourneyFiles(newJourneyFileSet);

      await vi.waitFor(() => expect(store.lint().status).toBe('done'));

      expect(store.journeyFiles().map((row) => row.diagnostics?.errors)).toEqual([0, 0, 0]);
      expect(store.lint().journeyFileSetProblems).toEqual([]);
    });

    it('gives a created JourneyProfile a reference to every SegmentProfile of the Journey file set in upload order, then to the new ones', async () => {
      await upload([SP_SHORT, SP_LONG]);

      store.createJourneyFiles({ ...onlySegment, journeyProfileFileName: 'JP_NEW_v0.0.xml' });

      expect(references('JP_NEW_v0.0.xml')).toEqual([
        ['SP_SHORT', '1', '0'],
        ['SP_LONG', '1', '0'],
        ['SP_NEW', '0', '0'],
      ]);
      expect(store.missingSegmentProfiles()).toEqual([]);
    });

    it('appends a reference to the JourneyProfile of the Journey file set and keeps the rest of it byte for byte', async () => {
      await upload([JP, SP_LONG, SP_SHORT]);
      const before = store.journeyFileText('SFERA_JP_TEST.xml') ?? '';
      const cut = before.indexOf('<General_JP_Information>');

      expect(store.createJourneyFiles(onlySegment)).toEqual({ ok: true });

      const after = store.journeyFileText('SFERA_JP_TEST.xml') ?? '';
      expect(after.startsWith(before.slice(0, cut))).toBe(true);
      expect(after.endsWith(before.slice(cut))).toBe(true);
      expect(after.slice(cut, after.length - (before.length - cut))).toBe(
        '<SegmentProfileReference SP_ID="SP_NEW" SP_VersionMajor="0" SP_VersionMinor="0">\n' +
          '        <SP_Zone>\n' +
          '            <IM_ID>0085</IM_ID>\n' +
          '        </SP_Zone>\n' +
          '    </SegmentProfileReference>\n\n    ',
      );
      expect(references('SFERA_JP_TEST.xml').at(-1)).toEqual(['SP_NEW', '0', '0']);
      expect(store.reviewFiles().map(({ fileName, changed }) => [fileName, changed])).toEqual([
        ['SFERA_JP_TEST.xml', true],
        ['SFERA_SP_LONG.xml', false],
        ['SFERA_SP_SHORT.xml', false],
        ['SP_NEW_v0.0.xml', true],
      ]);
    });

    it('lists a reference without a JourneyFile as missing, and resolves it with a SegmentProfile of its versions', async () => {
      await upload([JP, SP_LONG, SP_SHORT]);
      const [missing] = store.missingSegmentProfiles();
      expect(store.missingSegmentProfiles()).toEqual([
        { spId: 'SP_MISSING', versionMajor: '1', versionMinor: '0' },
      ]);

      store.createJourneyFiles({
        segmentProfiles: [{ ...missing, length: '500' }],
        imId: '1285',
        ruId: '',
      });

      expect(store.missingSegmentProfiles()).toEqual([]);
      expect(store.reviewFiles().at(-1)?.fileName).toBe('SP_MISSING_v1.0.xml');
      expect(references('SFERA_JP_TEST.xml')).toEqual([
        ['SP_LONG', '1', '0'],
        ['SP_MISSING', '1', '0'],
        ['SP_SHORT', '1', '0'],
      ]);
      expect(store.reviewFiles()[0].changed).toBe(false);
    });

    it('refuses an SP_ID and version that a SegmentProfile of the Journey file set has, and changes nothing', async () => {
      await upload([JP, SP_SHORT]);
      const before = store.journeyFileText('SFERA_JP_TEST.xml');

      const result = store.createJourneyFiles({
        segmentProfiles: [newSegment, { ...newSegment, spId: 'SP_SHORT', versionMajor: '1' }],
        imId: '1285',
        ruId: '',
      });

      expect(result).toEqual({
        ok: false,
        refusal: { reason: 'segmentProfileExists', spIds: ['SP_SHORT'] },
      });
      expect(store.reviewFiles().map((file) => file.fileName)).toEqual([
        'SFERA_JP_TEST.xml',
        'SFERA_SP_SHORT.xml',
      ]);
      expect(store.journeyFileText('SFERA_JP_TEST.xml')).toBe(before);
    });

    it('refuses a second JourneyProfile and a second TrainCharacteristics', async () => {
      await upload([JP, TC]);

      expect(
        store.createJourneyFiles({ ...onlySegment, journeyProfileFileName: 'JP_NEW_v0.0.xml' }),
      ).toEqual({ ok: false, refusal: { reason: 'journeyProfileExists' } });
      expect(
        store.createJourneyFiles({ ...onlySegment, trainCharacteristicsId: 'TC_NEW', ruId: '1' }),
      ).toEqual({ ok: false, refusal: { reason: 'trainCharacteristicsExists' } });
      expect(store.reviewFiles()).toHaveLength(2);
    });

    it('says what the Journey file set has, for what the flow may offer', async () => {
      expect(store.journeyFileSetInventory()).toEqual({
        hasJourneyProfile: false,
        hasTrainCharacteristics: false,
        segmentProfiles: [],
      });

      await upload([JP, SP_SHORT, TC]);

      expect(store.journeyFileSetInventory()).toEqual({
        hasJourneyProfile: true,
        hasTrainCharacteristics: true,
        segmentProfiles: [{ spId: 'SP_SHORT', versionMajor: '1', versionMinor: '0', imId: '1285' }],
      });
    });

    it('suggests the IM_ID and the TC_RU_ID of the JourneyFiles, and nothing without them', async () => {
      expect(store.suggestedCompanyIds()).toEqual({ imId: '', ruId: '' });

      await upload([new File(['<SegmentProfile SP_ID="X" SP_VersionMajor="1"/>'], 'x.xml')]);
      expect(store.suggestedCompanyIds()).toEqual({ imId: '', ruId: '' });

      await upload([SP_SHORT]);
      expect(store.suggestedCompanyIds()).toEqual({ imId: '1285', ruId: '' });

      await upload([TC]);
      expect(store.suggestedCompanyIds()).toEqual({ imId: '1285', ruId: '1285' });
    });

    it('counts the content of a created file as edits that an upload would lose', async () => {
      store.createJourneyFiles(onlySegment);

      await store.stageUpload([
        new File(
          ['<SegmentProfile SP_ID="SP_NEW" SP_VersionMajor="0" SP_VersionMinor="0"/>'],
          'sp-new.xml',
        ),
      ]);

      expect(store.uploadPreview()?.[0]).toMatchObject({
        effect: 'lost',
        replaced: { fileName: 'SP_NEW_v0.0.xml', edited: true },
      });
    });
  });

  describe('RangeBoundaries', () => {
    it('gives a RangeBoundary per SegmentProfileReference in JourneyProfile order, resolved or not', async () => {
      await upload([SP_SHORT, TC, JP, SP_LONG]);

      expect(store.segmentViewBoundaries()).toEqual([
        {
          segmentIndex: 0,
          segmentProfileId: 'SP_LONG',
          name: 'Alpwil - Dorfmatt',
          length: '250000',
          resolved: true,
        },
        { segmentIndex: 1, segmentProfileId: 'SP_MISSING', resolved: false },
        {
          segmentIndex: 2,
          segmentProfileId: 'SP_SHORT',
          name: 'Bachtal - Chilchberg',
          length: '1000',
          resolved: true,
        },
      ]);
    });

    it('counts a reference to a SegmentProfile without JourneyPoints as resolved', async () => {
      const empty = new File(
        [
          '<SegmentProfile SP_ID="SP_MISSING" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="300"/>',
        ],
        'SFERA_SP_EMPTY.xml',
      );

      await upload([JP, SP_LONG, SP_SHORT, empty]);

      expect(store.segmentViewBoundaries()[1]).toEqual({
        segmentIndex: 1,
        segmentProfileId: 'SP_MISSING',
        length: '300',
        resolved: true,
      });
    });

    it('has no RangeBoundary without a JourneyProfile', async () => {
      await upload([SP_LONG]);

      expect(store.segmentViewBoundaries()).toEqual([]);
    });
  });

  describe('editing a ServicePoint', () => {
    beforeEach(() => upload([JP, SP_LONG, SP_SHORT, TC]));

    it('renames the TAF_TAP_Location of its own SegmentProfile, and nothing in another one', async () => {
      store.setServicePointName('tp:SP_SHORT/Bachtal', 'Bachtal Süd');

      expect(servicePoint('tp:SP_SHORT/Bachtal').name).toBe('Bachtal Süd');
      expect(servicePoint('tp:SP_LONG/Bachtal').name).toBeUndefined();
      expect(await exported('SFERA_SP_SHORT.xml')).toContain(
        '<teltsi_PrimaryLocationName>Bachtal Süd</teltsi_PrimaryLocationName>',
      );
      expect(await exported('SFERA_SP_LONG.xml')).toBe(joinStartTags(longSegment));
    });

    it('changes nothing for a ServicePoint whose own SegmentProfile has no TAF_TAP_Location with its code', async () => {
      store.setServicePointName('tp:SP_LONG/Bachtal', 'Bachtal Süd');
      store.setServicePointAbbreviation('tp:SP_LONG/Bachtal', 'BTS');

      expect(servicePoint('tp:SP_LONG/Bachtal')).toMatchObject({
        tafTapLocationFound: false,
        name: undefined,
        abbreviation: undefined,
      });
      expect(await exported('SFERA_SP_SHORT.xml')).toBe(joinStartTags(shortSegment));
    });

    it('removes the name element when the name is cleared, and adds it back indented', async () => {
      store.setServicePointName('tp:SP_LONG/Alpwil', '  ');

      expect(servicePoint('tp:SP_LONG/Alpwil').name).toBeUndefined();
      expect(await exported('SFERA_SP_LONG.xml')).not.toContain('teltsi_PrimaryLocationName');

      store.setServicePointName('tp:SP_LONG/Alpwil', 'Alpwil Dorf');

      expect(await exported('SFERA_SP_LONG.xml')).toContain(
        [
          '                <teltsi_LocationPrimaryCode>00001</teltsi_LocationPrimaryCode>',
          '                <teltsi_PrimaryLocationName>Alpwil Dorf</teltsi_PrimaryLocationName>',
          '            </TAF_TAP_LocationIdent>',
        ].join('\n'),
      );
    });

    it('sets the abbreviation of the TAF_TAP_Location, and removes it when cleared', async () => {
      store.setServicePointAbbreviation('tp:SP_SHORT/Bachtal', 'BTS');

      expect(servicePoint('tp:SP_SHORT/Bachtal').abbreviation).toBe('BTS');
      expect(await exported('SFERA_SP_SHORT.xml')).toContain('TAF_TAP_location_abbreviation="BTS"');

      store.setServicePointAbbreviation('tp:SP_SHORT/Bachtal', '');

      expect(servicePoint('tp:SP_SHORT/Bachtal').abbreviation).toBeUndefined();
    });

    it('sets stop, skip or pass on the constraint of this ServicePoint only', async () => {
      store.setStopSkipPass('tp:SP_LONG/Bachtal', 'Stopping_Point');

      expect(servicePoint('tp:SP_LONG/Bachtal').stopSkipPass).toBe('Stopping_Point');
      expect(servicePoint('tp:SP_SHORT/Bachtal').stopSkipPass).toBe('Skipped_Stopping_Point');
      expect(await exported('SFERA_JP_TEST.xml')).not.toContain('Passing_Point');
    });
  });

  describe('changing a location code', () => {
    beforeEach(() => upload([JP, SP_LONG, SP_SHORT, TC]));

    it('changes the own TimingPoint and TAF_TAP_Location, and leaves the same code in another SegmentProfile', async () => {
      expect(
        store.setLocationCode('tp:SP_SHORT/Bachtal', {
          countryCode: 'CH',
          primaryLocationCode: '00042',
        }),
      ).toBeUndefined();

      expect(servicePoint('tp:SP_SHORT/Bachtal')).toMatchObject({
        countryCode: 'CH',
        primaryLocationCode: '00042',
        tafTapLocationFound: true,
        name: 'Bachtal',
      });
      expect(servicePoint('tp:SP_LONG/Bachtal').primaryLocationCode).toBe('00002');
      expect(await exported('SFERA_SP_SHORT.xml')).not.toContain('00002');
      expect(await exported('SFERA_SP_LONG.xml')).toBe(joinStartTags(longSegment));
    });

    it('leaves another TimingPoint of the same SegmentProfile that refers to the same code as it is', async () => {
      store.setLocationCode('tp:SP_LONG/Alpwil', {
        countryCode: 'CH',
        primaryLocationCode: '00011',
      });

      const segmentProfile = await exported('SFERA_SP_LONG.xml');
      expect(segmentProfile.match(/00011/g)).toHaveLength(2);
      expect(segmentProfile).toContain(
        [
          '        <TimingPoint TP_ID="Gleisdreieck" location="130000">',
          '            <TAF_TAP_LocationReference>',
          '                <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>',
          '                <teltsi_LocationPrimaryCode>00001</teltsi_LocationPrimaryCode>',
        ].join('\n'),
      );
    });

    it('accepts a code that another SegmentProfile uses', async () => {
      expect(
        store.setLocationCode('tp:SP_SHORT/Chilchberg', {
          countryCode: 'CH',
          primaryLocationCode: '00001',
        }),
      ).toBeUndefined();

      expect(servicePoint('tp:SP_SHORT/Chilchberg').primaryLocationCode).toBe('00001');
      expect(await exported('SFERA_SP_LONG.xml')).toBe(joinStartTags(longSegment));
    });

    it('refuses a code that another TAF_TAP_Location of the same SegmentProfile has, and changes nothing', async () => {
      const before = await exported('SFERA_SP_LONG.xml');

      expect(
        store.setLocationCode('tp:SP_LONG/Bachtal', {
          countryCode: 'CH',
          primaryLocationCode: '00001',
        }),
      ).toEqual({
        reason: 'locationCodeInUse',
        usedBy: 'Alpwil',
      });
      expect(servicePoint('tp:SP_LONG/Bachtal').primaryLocationCode).toBe('00002');
      expect(await exported('SFERA_SP_LONG.xml')).toBe(before);
    });

    it('refuses a code without a country code or primary location code', () => {
      expect(
        store.setLocationCode('tp:SP_LONG/Bachtal', {
          countryCode: 'CH',
          primaryLocationCode: ' ',
        }),
      ).toEqual({
        reason: 'locationCodeIncomplete',
      });
      expect(servicePoint('tp:SP_LONG/Bachtal').primaryLocationCode).toBe('00002');
    });

    it('refuses a code that a TimingPoint of the same SegmentProfile without a TAF_TAP_Location refers to', () => {
      expect(
        store.setLocationCode('tp:SP_SHORT/Bachtal', {
          countryCode: 'CH',
          primaryLocationCode: '00099',
        }),
      ).toEqual({ reason: 'locationCodeInUse', usedBy: 'Chilchberg' });
      expect(servicePoint('tp:SP_SHORT/Chilchberg').primaryLocationCode).toBe('00099');
      expect(servicePoint('tp:SP_SHORT/Bachtal').primaryLocationCode).toBe('00002');
    });

    it('changes only the reference of a ServicePoint whose TAF_TAP_Location is missing', () => {
      store.setLocationCode('tp:SP_SHORT/Chilchberg', {
        countryCode: 'CH',
        primaryLocationCode: '00098',
      });

      expect(servicePoint('tp:SP_SHORT/Chilchberg')).toMatchObject({
        primaryLocationCode: '00098',
        tafTapLocationFound: false,
      });
    });
  });

  describe('changing a TP_ID', () => {
    beforeEach(() => upload([JP, SP_LONG, SP_SHORT, TC]));

    it('changes the TimingPoint and the constraint of its Row, and leaves the same TP_ID in another SegmentProfile', async () => {
      expect(store.setTimingPointId('tp:SP_SHORT/Bachtal', ' Bachtal Sued ')).toEqual({
        ok: true,
        key: 'tp:SP_SHORT/Bachtal Sued',
      });

      expect(servicePoint('tp:SP_SHORT/Bachtal Sued')).toMatchObject({
        timingPointId: 'Bachtal Sued',
        name: 'Bachtal',
        stopSkipPass: 'Skipped_Stopping_Point',
      });
      expect(servicePoint('tp:SP_LONG/Bachtal').timingPointId).toBe('Bachtal');
      expect(await exported('SFERA_SP_SHORT.xml')).toBe(
        joinStartTags(shortSegment).replace('TP_ID="Bachtal"', 'TP_ID="Bachtal Sued"'),
      );
      expect(await exported('SFERA_SP_LONG.xml')).toBe(joinStartTags(longSegment));
      const journeyProfile = await exported('SFERA_JP_TEST.xml');
      expect(journeyProfile).toContain(
        [
          '        <TimingPointConstraints TP_StopSkipPass="Skipped_Stopping_Point">',
          '            <TimingPointReference>',
          '                <TP_ID_Reference TP_ID="Bachtal Sued"/>',
        ].join('\n'),
      );
      expect(journeyProfile.match(/TP_ID="Bachtal"/g)).toHaveLength(1);
    });

    it('refuses a TP_ID that another TimingPoint of the same SegmentProfile has, and changes nothing', async () => {
      expect(store.setTimingPointId('tp:SP_SHORT/Bachtal', 'Chilchberg')).toEqual({
        ok: false,
        refusal: { reason: 'timingPointIdInUse', segmentProfileId: 'SP_SHORT' },
      });

      expect(servicePoint('tp:SP_SHORT/Bachtal').timingPointId).toBe('Bachtal');
      expect(await exported('SFERA_SP_SHORT.xml')).toBe(joinStartTags(shortSegment));
      expect(await exported('SFERA_JP_TEST.xml')).toBe(joinStartTags(journeyProfile));
    });

    it('refuses a TP_ID that another constraint of the same SegmentProfileReference references', () => {
      expect(store.setTimingPointId('tp:SP_LONG/Bachtal', 'Ghost')).toEqual({
        ok: false,
        refusal: { reason: 'timingPointIdInUse', segmentProfileId: 'SP_LONG' },
      });
      expect(servicePoint('tp:SP_LONG/Bachtal').timingPointId).toBe('Bachtal');
    });

    it('accepts a TP_ID that another SegmentProfile uses', async () => {
      expect(store.setTimingPointId('tp:SP_SHORT/Chilchberg', 'Alpwil')).toEqual({
        ok: true,
        key: 'tp:SP_SHORT/Alpwil',
      });

      expect(
        store.journeyPoints().filter((point) => point.key === 'tp:SP_SHORT/Alpwil'),
      ).toHaveLength(1);
      expect(servicePoint('tp:SP_LONG/Alpwil').stopSkipPass).toBe('Stopping_Point');
      expect(await exported('SFERA_SP_LONG.xml')).toBe(joinStartTags(longSegment));
    });

    it('refuses a blank TP_ID', async () => {
      expect(store.setTimingPointId('tp:SP_SHORT/Bachtal', '  ')).toEqual({
        ok: false,
        refusal: { reason: 'timingPointIdBlank' },
      });
      expect(await exported('SFERA_SP_SHORT.xml')).toBe(joinStartTags(shortSegment));
    });

    it('does nothing for an unknown key', () => {
      expect(store.setTimingPointId('tp:SP_LONG/Nowhere', 'Somewhere')).toBeUndefined();
    });
  });

  describe('typing a location', () => {
    beforeEach(() => upload([JP, SP_LONG, SP_SHORT, TC]));

    it('moves a ServicePoint within its SegmentProfile and shifts its TAF_TAP_Location there', async () => {
      store.setLocation('tp:SP_LONG/Alpwil', 100);

      expect(
        store
          .journeyPoints()
          .map((candidate) => candidate.key)
          .slice(0, 2),
      ).toEqual(['sig:SP_LONG/S1', 'tp:SP_LONG/Alpwil']);
      expect(servicePoint('tp:SP_LONG/Alpwil').location).toBe(100);
      const segmentProfile = await exported('SFERA_SP_LONG.xml');
      expect(segmentProfile).toContain('<TimingPoint TP_ID="Alpwil" location="100.0">');
      expect(segmentProfile).toContain('startLocation="100.0" endLocation="100.0"');
    });

    it('leaves a TAF_TAP_Location in another SegmentProfile where it is', async () => {
      store.setLocation('tp:SP_LONG/Bachtal', 125000);

      expect(servicePoint('tp:SP_LONG/Bachtal').location).toBe(125000);
      expect(await exported('SFERA_SP_SHORT.xml')).toContain(
        'startLocation="400" endLocation="600"',
      );
    });

    it('moves a Signal and writes the location with one decimal', async () => {
      store.setLocation('sig:SP_LONG/S2', 1000.5);

      expect(signal('sig:SP_LONG/S2').location).toBe(1000.5);
      expect(await exported('SFERA_SP_LONG.xml')).toContain(
        '<Signal_ID signal_ID_Physical="S2" location="1000.5"/>',
      );
    });

    it('rounds a typed location to 0.1 m', async () => {
      store.setLocation('sig:SP_LONG/S2', 1000.44);

      expect(signal('sig:SP_LONG/S2').location).toBe(1000.4);
      expect(await exported('SFERA_SP_LONG.xml')).toContain(
        '<Signal_ID signal_ID_Physical="S2" location="1000.4"/>',
      );
    });

    it('raises SP_Length to a typed location above it', async () => {
      store.setLocation('tp:SP_SHORT/Chilchberg', 1200);

      expect(servicePoint('tp:SP_SHORT/Chilchberg').location).toBe(1200);
      expect(store.segmentViewBoundaries()[2].length).toBe('1200.0');
      expect(await exported('SFERA_SP_SHORT.xml')).toContain('SP_Length="1200.0"');
    });

    it('moves the element among its siblings so that they stay in location order', async () => {
      store.setLocation('tp:SP_LONG/Alpwil', 125000);

      expect(
        store
          .journeyPoints()
          .map((candidate) => candidate.key)
          .slice(0, 3),
      ).toEqual(['sig:SP_LONG/S1', 'tp:SP_LONG/Bachtal', 'tp:SP_LONG/Alpwil']);
      const segmentProfile = await exported('SFERA_SP_LONG.xml');
      // The moved TimingPoint keeps its own whitespace, which has no blank line as it was first.
      expect(segmentProfile).toContain(
        [
          '        </TimingPoint>',
          '        <TimingPoint TP_ID="Alpwil" location="125000.0">',
          '            <TAF_TAP_LocationReference>',
          '                <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>',
          '                <teltsi_LocationPrimaryCode>00001</teltsi_LocationPrimaryCode>',
          '            </TAF_TAP_LocationReference>',
          '        </TimingPoint>',
          '',
          '        <TimingPoint TP_ID="Gleisdreieck" location="130000">',
        ].join('\n'),
      );
      expect(segmentProfile).toContain(
        ['    <SP_Points>', '', '        <TimingPoint TP_ID="Bachtal" location="120000">'].join(
          '\n',
        ),
      );
      // Ghost has no location, so the constraint goes after it, before the TrainCharacteristicsRef.
      expect(await exported('SFERA_JP_TEST.xml')).toMatch(
        /TP_ID="Bachtal"[\s\S]*TP_ID="Ghost"[\s\S]*TP_ID="Alpwil"[\s\S]*<TrainCharacteristicsRef/,
      );
    });

    it('keeps a tie with a neighbour in document order', async () => {
      store.setLocation('sig:SP_LONG/S1', 120000);

      expect(
        store
          .journeyPoints()
          .map((candidate) => candidate.key)
          .slice(0, 3),
      ).toEqual(['tp:SP_LONG/Alpwil', 'tp:SP_LONG/Bachtal', 'sig:SP_LONG/S1']);
      expect(signal('sig:SP_LONG/S1').location).toBe(120000);
    });

    it('ignores a location that is negative or not a number', () => {
      store.setLocation('sig:SP_LONG/S2', -1);
      store.setLocation('sig:SP_LONG/S2', NaN);

      expect(signal('sig:SP_LONG/S2').location).toBe(240000);
    });
  });

  describe('dragging a JourneyPoint inside its SegmentProfile', () => {
    beforeEach(() => upload([JP, SP_LONG, SP_SHORT, TC]));

    function keys(): string[] {
      return store.journeyPoints().map((candidate) => candidate.key);
    }

    it('gives the dragged Signal the location slot it was dropped into, and shifts the one between', async () => {
      expect(store.moveJourneyPoint('sig:SP_LONG/S2', 2)).toBeUndefined();

      expect(keys().slice(0, 5)).toEqual([
        'tp:SP_LONG/Alpwil',
        'sig:SP_LONG/S1',
        'sig:SP_LONG/S2',
        'tp:SP_LONG/Bachtal',
        'sig:SP_LONG/S3',
      ]);
      expect(signal('sig:SP_LONG/S2').location).toBe(120000);
      expect(servicePoint('tp:SP_LONG/Bachtal').location).toBe(240000);
      const segmentProfile = await exported('SFERA_SP_LONG.xml');
      expect(segmentProfile).toContain('<Signal_ID signal_ID_Physical="S2" location="120000.0"/>');
      expect(segmentProfile).toContain('<TimingPoint TP_ID="Bachtal" location="240000.0">');
      expect(segmentProfile).toMatch(/TP_ID="Gleisdreieck"[\s\S]*TP_ID="Bachtal"/);
      expect(segmentProfile).toContain('SP_Length="250000"');
    });

    it('replaces a typed location: the dragged ServicePoint takes the slot, the one between takes the typed one', async () => {
      store.setLocation('tp:SP_LONG/Alpwil', 50);
      store.moveJourneyPoint('tp:SP_LONG/Alpwil', 2);

      expect(keys().slice(0, 4)).toEqual([
        'sig:SP_LONG/S1',
        'tp:SP_LONG/Bachtal',
        'tp:SP_LONG/Alpwil',
        'sig:SP_LONG/S2',
      ]);
      expect(servicePoint('tp:SP_LONG/Alpwil').location).toBe(120000);
      expect(servicePoint('tp:SP_LONG/Bachtal').location).toBe(50);
      expect(await exported('SFERA_SP_LONG.xml')).toContain(
        'startLocation="120000.0" endLocation="120000.0"',
      );
    });

    it('takes the slot of the last JourneyPoint when dropped below it, and leaves SP_Length as it is', async () => {
      store.moveJourneyPoint('tp:SP_SHORT/Bachtal', 7);

      expect(keys().slice(5)).toEqual([
        'sig:SP_SHORT/S1',
        'tp:SP_SHORT/Chilchberg',
        'tp:SP_SHORT/Bachtal',
      ]);
      expect(servicePoint('tp:SP_SHORT/Bachtal').location).toBe(800);
      expect(servicePoint('tp:SP_SHORT/Chilchberg').location).toBe(500);
      expect(store.segmentViewBoundaries()[2].length).toBe('1000');
      const segmentProfile = await exported('SFERA_SP_SHORT.xml');
      expect(segmentProfile).toMatch(/TP_ID="Chilchberg"[\s\S]*TP_ID="Bachtal"/);
      expect(segmentProfile).toContain('startLocation="700.0" endLocation="900.0"');
      expect(await exported('SFERA_JP_TEST.xml')).toMatch(
        /TP_ID="Chilchberg"[\s\S]*Skipped_Stopping_Point/,
      );
    });

    it('separates a tie at 0 that the dragged Signal lands in, and raises SP_Length only to the locations it writes', async () => {
      store.clear();
      await upload([JP_KALTBRUNN, SP_KALTBRUNN]);
      expect(keys()).toEqual([
        'tp:2029_24_Kaltbrunn/Kaltbrunn',
        'sig:2029_24_Kaltbrunn/B3',
        'sig:2029_24_Kaltbrunn/G825',
      ]);

      store.moveJourneyPoint('sig:2029_24_Kaltbrunn/G825', 1);

      expect(keys()).toEqual([
        'tp:2029_24_Kaltbrunn/Kaltbrunn',
        'sig:2029_24_Kaltbrunn/G825',
        'sig:2029_24_Kaltbrunn/B3',
      ]);
      expect(signal('sig:2029_24_Kaltbrunn/G825').location).toBe(4985);
      expect(signal('sig:2029_24_Kaltbrunn/B3').location).toBe(9970);
      // B3 shifts into the slot at 9970, which the file's SP_Length of 3400 did not cover.
      expect(store.segmentViewBoundaries()[0].length).toBe('9970.0');
      const segmentProfile = await exported('SFERA_SP_KALTBRUNN.xml');
      expect(segmentProfile).toContain('<TimingPoint TP_ID="Kaltbrunn" location="0">');
      expect(segmentProfile).toMatch(/signal_ID_Physical="G825"[\s\S]*signal_ID_Physical="B3"/);
    });
  });

  describe('editing a Signal', () => {
    beforeEach(() => upload([JP, SP_LONG, SP_SHORT, TC]));

    it('sets the SignalName, and adds the physical characteristics when they are missing', async () => {
      store.setSignalName('sig:SP_LONG/S3', 'E240');

      expect(signal('sig:SP_LONG/S3').signalName).toBe('E240');
      expect(await exported('SFERA_SP_LONG.xml')).toContain(
        [
          '            <SignalFunction>entry</SignalFunction>',
          '            <SignalPhysicalCharacteristics visualIdentifier="E240"/>',
          '        </Signal>',
        ].join('\n'),
      );
    });

    it('removes the SignalName when it is cleared', () => {
      store.setSignalName('sig:SP_LONG/S2', '');

      expect(signal('sig:SP_LONG/S2').signalName).toBeUndefined();
    });

    it('replaces the functions in the position the XSD requires', async () => {
      store.setSignalFunctions('sig:SP_LONG/S2', ['entry', 'exit']);

      expect(signal('sig:SP_LONG/S2').functions).toEqual(['entry', 'exit']);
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
      store.setSignalFunctions('sig:SP_SHORT/S1', []);

      expect(signal('sig:SP_SHORT/S1').functions).toEqual([]);
      expect(await exported('SFERA_SP_SHORT.xml')).not.toContain('SignalFunction');
    });
  });

  describe('adding a JourneyPoint', () => {
    beforeEach(() => upload([JP, SP_LONG, SP_SHORT, TC]));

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

    it('adds a ServicePoint to the SegmentProfile and the JourneyProfile at the midpoint of the gap', async () => {
      const key = addedKey(store.addJourneyPoint(neudorf, 3));
      const id = key.replace('tp:SP_LONG/', '');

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
          `        <TimingPoint TP_ID="${id}" location="180000.0">`,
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
          '        <TAF_TAP_Location startEndQualifier="StartsEnds" startLocation="180000.0" endLocation="180000.0" TAF_TAP_location_abbreviation="ND">',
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
      const id = addedKey(store.addJourneyPoint(neudorf, 2)).replace('tp:SP_LONG/', '');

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
      const id = key.replace('sig:SP_SHORT/', '');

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
          `            <Signal_ID signal_ID_Physical="${id}" location="400.0"/>`,
          '            <SignalFunction>block</SignalFunction>',
          '            <SignalFunction>entry</SignalFunction>',
          '            <SignalPhysicalCharacteristics visualIdentifier="D400"/>',
          '        </Signal>',
          '    </SP_Points>',
        ].join('\n'),
      );
      expect(await exported('SFERA_JP_TEST.xml')).toBe(journeyProfile);
    });

    it('leaves out the SignalName and the abbreviation when they are blank', async () => {
      store.addJourneyPoint({ kind: 'signal', signalName: ' ', functions: [] }, 6);
      store.addJourneyPoint({ ...neudorf, abbreviation: '', name: '' }, 3);

      const segmentProfiles =
        (await exported('SFERA_SP_SHORT.xml')) + (await exported('SFERA_SP_LONG.xml'));
      expect(segmentProfiles).not.toContain('visualIdentifier=""');
      expect(segmentProfiles).toContain(
        'startLocation="180000.0" endLocation="180000.0">\n            <TAF_TAP_LocationIdent>',
      );
      expect(segmentProfiles).not.toContain('<teltsi_PrimaryLocationName></');
    });

    it('suggests the lowest CH primary location code that is not in use', () => {
      expect(store.suggestedPrimaryLocationCode()).toBe('00003');

      store.addJourneyPoint(neudorf, 3);

      expect(store.suggestedPrimaryLocationCode()).toBe('00004');
    });

    it('accepts a location code that only another SegmentProfile uses', () => {
      const result = store.addJourneyPoint({ ...neudorf, primaryLocationCode: '00099' }, 3);

      expect(result.ok).toBe(true);
      expect(store.journeyPoints()[3]).toMatchObject({
        segmentProfileId: 'SP_LONG',
        primaryLocationCode: '00099',
        name: 'Neudorf',
      });
    });

    it('refuses a location code that the target SegmentProfile uses, and changes nothing', async () => {
      const before = await exported('SFERA_SP_LONG.xml');

      expect(store.addJourneyPoint({ ...neudorf, primaryLocationCode: '00002' }, 3)).toEqual({
        ok: false,
        refusal: { reason: 'locationCodeInUse', usedBy: 'Bachtal' },
      });
      expect(store.addJourneyPoint({ ...neudorf, primaryLocationCode: ' 00099 ' }, 8)).toEqual({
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
      await upload([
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

      const id = addedKey(store.addJourneyPoint(neudorf, 0)).replace('tp:SP_EMPTY/', '');

      expect(store.journeyPoints()).toMatchObject([{ location: 500, name: 'Neudorf' }]);
      expect(await exported('SP.xml')).toContain(
        [
          '    </SP_Zone>',
          '    <SP_Points>',
          `        <TimingPoint TP_ID="${id}" location="500.0">`,
        ].join('\n'),
      );
      expect(await exported('SP.xml')).toContain(
        ['        </TimingPoint>', '    </SP_Points>', '    <SP_Areas>'].join('\n'),
      );
      expect(await exported('JP.xml')).toContain(
        [
          '    <SegmentProfileReference SP_ID="SP_EMPTY" SP_VersionMajor="1" SP_VersionMinor="0">',
          // The only ServicePoint is the last one of the Journey.
          '        <TimingPointConstraints TP_StopSkipPass="Passing_Point" TP_Information="End_of_Journey">',
        ].join('\n'),
      );
    });

    it('gives a first SegmentProfile without a valid SP_Length one, from its first JourneyPoint', async () => {
      const segmentProfile = (id: string, length: string) =>
        new File(
          [`<SegmentProfile SP_ID="${id}" SP_VersionMajor="1" SP_VersionMinor="0"${length}/>`],
          `${id}.xml`,
        );
      await upload([
        new File(
          [
            '<JourneyProfile><SegmentProfileReference SP_ID="SP_A" SP_VersionMajor="1" SP_VersionMinor="0"/><SegmentProfileReference SP_ID="SP_B" SP_VersionMajor="1" SP_VersionMinor="0"/></JourneyProfile>',
          ],
          'JP.xml',
        ),
        segmentProfile('SP_A', ''),
        segmentProfile('SP_B', ' SP_Length="1000"'),
      ]);

      expect(store.previewAdd(0)).toEqual({ segmentProfileId: 'SP_A', location: 500 });
      addedKey(store.addJourneyPoint(neudorf, 0));

      expect(store.journeyPoints()).toMatchObject([{ segmentProfileId: 'SP_A', location: 500 }]);
      expect(await exported('SP_A.xml')).toContain('SP_Length="500.0"');
    });

    it('refuses an add without a SegmentProfile', async () => {
      await upload([new File(['<JourneyProfile/>'], 'JP.xml')]);

      expect(store.previewAdd(0)).toBeUndefined();
      expect(store.addJourneyPoint(neudorf, 0)).toEqual({
        ok: false,
        refusal: { reason: 'noPlace' },
      });
    });

    it('puts a ServicePoint added above a first one at 0 at 0, and spreads the tied group below it', async () => {
      expect(store.previewAdd(0)).toEqual({ segmentProfileId: 'SP_LONG', location: 0 });

      const key = addedKey(store.addJourneyPoint(neudorf, 0));

      expect(store.journeyPoints().slice(0, 3)).toMatchObject([
        { key, location: 0 },
        { key: 'tp:SP_LONG/Alpwil', location: 40000 },
        { key: 'sig:SP_LONG/S1', location: 80000 },
      ]);
      const segmentProfile = await exported('SFERA_SP_LONG.xml');
      expect(segmentProfile).toContain('<TimingPoint TP_ID="Alpwil" location="40000.0">');
      expect(segmentProfile).toContain(
        'startLocation="40000.0" endLocation="40000.0" TAF_TAP_location_abbreviation="AW"',
      );
      expect(segmentProfile).toContain('<Signal_ID signal_ID_Physical="S1" location="80000.0"/>');
      expect(segmentProfile).toMatch(
        new RegExp(`TP_ID="${key.replace('tp:SP_LONG/', '')}"[\\s\\S]*TP_ID="Alpwil"`),
      );
      expect(segmentProfile).toContain('SP_Length="250000"');
    });

    it('grows SP_Length for a Signal added below a last JourneyPoint at SP_Length', async () => {
      store.setLocation('tp:SP_SHORT/Chilchberg', 1000);
      expect(store.previewAdd(8)).toEqual({ segmentProfileId: 'SP_SHORT', location: 1350 });

      const key = addedKey(
        store.addJourneyPoint({ kind: 'signal', signalName: 'E', functions: [] }, 8),
      );

      expect(store.journeyPoints().at(-1)).toMatchObject({ key, location: 1350 });
      expect(servicePoint('tp:SP_SHORT/Chilchberg').location).toBe(1000);
      expect(store.segmentViewBoundaries()[2].length).toBe('1350.0');
      expect(await exported('SFERA_SP_SHORT.xml')).toContain('SP_Length="1350.0"');
    });

    it('first raises SP_Length to the largest location in the file, then places the JourneyPoint', async () => {
      store.clear();
      await upload([JP_KALTBRUNN, SP_KALTBRUNN]);
      expect(store.previewAdd(3)).toEqual({
        segmentProfileId: '2029_24_Kaltbrunn',
        location: 10065,
      });

      const key = addedKey(
        store.addJourneyPoint({ kind: 'signal', signalName: 'H', functions: ['block'] }, 3),
      );

      expect(store.journeyPoints().at(-1)).toMatchObject({ key, location: 10065 });
      expect(store.segmentViewBoundaries()[0].length).toBe('10160.0');
      const segmentProfile = await exported('SFERA_SP_KALTBRUNN.xml');
      expect(segmentProfile).toContain('SP_Length="10160.0"');
      expect(segmentProfile).toContain('<Signal_ID signal_ID_Physical="G825" location="9970"/>');
    });
  });

  describe('moving a JourneyPoint to another SegmentProfile', () => {
    beforeEach(() => upload([JP, SP_LONG, SP_SHORT, TC]));

    function keys(): string[] {
      return store.journeyPoints().map((candidate) => candidate.key);
    }

    it('moves a ServicePoint down with its TimingPoint, TAF_TAP_Location and constraint, into the gap it was dropped in', async () => {
      expect(store.moveJourneyPoint('tp:SP_LONG/Alpwil', 5)).toBeUndefined();

      expect(keys()).toEqual([
        'sig:SP_LONG/S1',
        'tp:SP_LONG/Bachtal',
        'sig:SP_LONG/S2',
        'sig:SP_LONG/S3',
        'sig:SP_SHORT/S1',
        'tp:SP_SHORT/Alpwil',
        'tp:SP_SHORT/Bachtal',
        'tp:SP_SHORT/Chilchberg',
      ]);
      expect(servicePoint('tp:SP_SHORT/Alpwil')).toMatchObject({
        location: 400,
        name: 'Alpwil',
        abbreviation: 'AW',
        stopSkipPass: 'Stopping_Point',
        tafTapLocationFound: true,
      });
      const long = await exported('SFERA_SP_LONG.xml');
      expect(long).not.toContain('TP_ID="Alpwil"');
      expect(long).not.toContain('<teltsi_PrimaryLocationName>Alpwil</teltsi_PrimaryLocationName>');
      expect(long).toContain('<TimingPoint TP_ID="Gleisdreieck" location="130000">');
      expect(long).toContain('SP_Length="250000"');
      const short = await exported('SFERA_SP_SHORT.xml');
      expect(short).toContain(
        [
          '    <SP_Points>',
          '        <TimingPoint TP_ID="Alpwil" location="400.0">',
          '            <TAF_TAP_LocationReference>',
          '                <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>',
          '                <teltsi_LocationPrimaryCode>00001</teltsi_LocationPrimaryCode>',
          '            </TAF_TAP_LocationReference>',
          '        </TimingPoint>',
          '        <TimingPoint TP_ID="Bachtal" location="500">',
        ].join('\n'),
      );
      expect(short).toContain(
        [
          '        </TAF_TAP_Location>',
          '',
          '        <TAF_TAP_Location startEndQualifier="StartsEnds" startLocation="400.0" endLocation="400.0" TAF_TAP_location_abbreviation="AW" TAF_TAP_location_type="station">',
        ].join('\n'),
      );
      const journeyProfile = await exported('SFERA_JP_TEST.xml');
      expect(journeyProfile).toMatch(
        /SP_ID="SP_SHORT"[\s\S]*TP_ID="Alpwil"[\s\S]*Skipped_Stopping_Point[\s\S]*TP_ID="Chilchberg"/,
      );
      expect(journeyProfile).toMatch(
        /SP_ID="SP_LONG"[\s\S]*TP_ID="Bachtal"[\s\S]*SP_ID="SP_MISSING"/,
      );
      expect(journeyProfile.match(/TP_ID="Alpwil"/g)).toHaveLength(1);
    });

    it('moves a ServicePoint up, where the Redistribution makes room, and the source SP_Length follows its last JourneyPoint', async () => {
      expect(store.moveJourneyPoint('tp:SP_SHORT/Chilchberg', 4)).toBeUndefined();

      expect(keys()).toEqual([
        'tp:SP_LONG/Alpwil',
        'sig:SP_LONG/S1',
        'tp:SP_LONG/Bachtal',
        'sig:SP_LONG/S2',
        'tp:SP_LONG/Chilchberg',
        'sig:SP_LONG/S3',
        'sig:SP_SHORT/S1',
        'tp:SP_SHORT/Bachtal',
      ]);
      expect(servicePoint('tp:SP_LONG/Chilchberg').location).toBe(245000);
      expect(signal('sig:SP_LONG/S3').location).toBe(250000);
      expect(store.segmentViewBoundaries().map((boundary) => boundary.length)).toEqual([
        '250000',
        undefined,
        '700.0',
      ]);
      const long = await exported('SFERA_SP_LONG.xml');
      expect(long).toMatch(
        /TP_ID="Gleisdreieck" location="130000"[\s\S]*TP_ID="Chilchberg" location="245000.0"/,
      );
      expect(long).toContain('<Signal_ID signal_ID_Physical="S3" location="250000.0"/>');
      expect(await exported('SFERA_JP_TEST.xml')).toMatch(
        /TP_ID="Ghost"[\s\S]*TP_ID="Chilchberg"[\s\S]*TrainCharacteristicsRef/,
      );
    });

    it('moves a Signal with its Signal element', async () => {
      expect(store.moveJourneyPoint('sig:SP_LONG/S2', 7)).toBeUndefined();

      expect(keys().slice(4)).toEqual([
        'sig:SP_SHORT/S1',
        'tp:SP_SHORT/Bachtal',
        'tp:SP_SHORT/Chilchberg',
        'sig:SP_SHORT/S2',
      ]);
      expect(signal('sig:SP_SHORT/S2')).toMatchObject({
        location: 900,
        signalName: 'B240',
        functions: ['block', 'distantOrRepeater'],
      });
      expect(await exported('SFERA_SP_LONG.xml')).not.toContain('S2');
      expect(await exported('SFERA_SP_SHORT.xml')).toContain(
        [
          '        </Signal>',
          '',
          '        <Signal>',
          '            <Signal_ID signal_ID_Physical="S2" location="900.0"/>',
          '            <SignalFunction>block</SignalFunction>',
          '            <SignalFunction>distantOrRepeater</SignalFunction>',
          '            <SignalPhysicalCharacteristics visualIdentifier="B240"/>',
          '        </Signal>',
          '    </SP_Points>',
        ].join('\n'),
      );
    });

    it('moves a Signal up, and the source SP_Length shrinks by the end gap it had', async () => {
      store.moveJourneyPoint('sig:SP_LONG/S2', 7);

      expect(store.moveJourneyPoint('sig:SP_SHORT/S2', 3)).toBeUndefined();

      expect(keys()).toEqual([
        'tp:SP_LONG/Alpwil',
        'sig:SP_LONG/S1',
        'tp:SP_LONG/Bachtal',
        'sig:SP_LONG/S2',
        'sig:SP_LONG/S3',
        'sig:SP_SHORT/S1',
        'tp:SP_SHORT/Bachtal',
        'tp:SP_SHORT/Chilchberg',
      ]);
      expect(signal('sig:SP_LONG/S2').location).toBe(180000);
      expect(store.segmentViewBoundaries()[2].length).toBe('900.0');
      const long = await exported('SFERA_SP_LONG.xml');
      expect(long).toMatch(
        /signal_ID_Physical="S1"[\s\S]*signal_ID_Physical="S2" location="180000.0"[\s\S]*signal_ID_Physical="S3"/,
      );
      expect(await exported('SFERA_SP_SHORT.xml')).not.toContain('S2');
    });

    it('refuses a ServicePoint whose TP_ID the target already has, and changes nothing', async () => {
      const before = [await exported('SFERA_SP_LONG.xml'), await exported('SFERA_JP_TEST.xml')];

      expect(store.moveJourneyPoint('tp:SP_LONG/Bachtal', 6)).toEqual({
        reason: 'timingPointIdInUse',
        segmentProfileId: 'SP_SHORT',
        value: 'Bachtal',
      });

      expect(servicePoint('tp:SP_LONG/Bachtal').location).toBe(120000);
      expect([await exported('SFERA_SP_LONG.xml'), await exported('SFERA_JP_TEST.xml')]).toEqual(
        before,
      );
    });

    it('refuses a ServicePoint whose location code the target already has', async () => {
      store.setTimingPointId('tp:SP_LONG/Bachtal', 'Bachtal2');
      const before = await exported('SFERA_SP_SHORT.xml');

      expect(store.moveJourneyPoint('tp:SP_LONG/Bachtal2', 6)).toEqual({
        reason: 'locationCodeInUse',
        segmentProfileId: 'SP_SHORT',
        value: 'CH 00002',
      });

      expect(await exported('SFERA_SP_SHORT.xml')).toBe(before);
    });

    it('refuses a Signal whose physical signal id the target already has', async () => {
      expect(store.moveJourneyPoint('sig:SP_SHORT/S1', 0)).toEqual({
        reason: 'signalIdInUse',
        segmentProfileId: 'SP_LONG',
        value: 'S1',
      });

      expect(signal('sig:SP_SHORT/S1').location).toBe(300);
      expect(await exported('SFERA_SP_SHORT.xml')).toBe(joinStartTags(shortSegment));
    });
  });

  describe('review', () => {
    it('lists every file in upload order as unchanged right after the upload', async () => {
      await upload([SP_SHORT, TC, JP, SP_LONG]);

      expect(store.reviewFiles()).toEqual([
        {
          key: 'SFERA_SP_SHORT.xml',
          fileName: 'SFERA_SP_SHORT.xml',
          root: 'SegmentProfile',
          changed: false,
        },
        {
          key: 'SFERA_TC_TEST.xml',
          fileName: 'SFERA_TC_TEST.xml',
          root: 'TrainCharacteristics',
          changed: false,
        },
        {
          key: 'SFERA_JP_TEST.xml',
          fileName: 'SFERA_JP_TEST.xml',
          root: 'JourneyProfile',
          changed: false,
        },
        {
          key: 'SFERA_SP_LONG.xml',
          fileName: 'SFERA_SP_LONG.xml',
          root: 'SegmentProfile',
          changed: false,
        },
      ]);
    });

    it('marks only the files that an edit changed', async () => {
      await upload([JP, SP_LONG, SP_SHORT, TC]);

      store.setServicePointName('tp:SP_LONG/Alpwil', 'Alpwil Dorf');

      expect(store.reviewFiles().map(({ fileName, changed }) => [fileName, changed])).toEqual([
        ['SFERA_JP_TEST.xml', false],
        ['SFERA_SP_LONG.xml', true],
        ['SFERA_SP_SHORT.xml', false],
        ['SFERA_TC_TEST.xml', false],
      ]);
    });

    it('marks a file that an edit changed back as unchanged', async () => {
      await upload([JP, SP_LONG, SP_SHORT, TC]);

      store.setServicePointName('tp:SP_LONG/Alpwil', 'Alpwil Dorf');
      store.setServicePointName('tp:SP_LONG/Alpwil', 'Alpwil');

      expect(store.reviewFiles().every((file) => !file.changed)).toBe(true);
    });

    it('does not count the start tags that the DOM joins into one line as a change', async () => {
      const split = new File(
        ['<SegmentProfile\n    SP_ID="SP_X"\n    SP_VersionMajor="1"/>\n'],
        'split.xml',
      );

      await upload([split]);

      expect(store.reviewFiles()[0].changed).toBe(false);
      expect(store.reviewTexts('split.xml')?.before).toBe(
        '<SegmentProfile SP_ID="SP_X" SP_VersionMajor="1"/>\n',
      );
    });

    it('gives the text before the edits and the text as exported', async () => {
      await upload([JP, SP_LONG, SP_SHORT, TC]);

      store.setServicePointName('tp:SP_LONG/Alpwil', 'Alpwil Dorf');

      const texts = store.reviewTexts('SFERA_SP_LONG.xml');
      expect(texts?.before).toContain('<teltsi_PrimaryLocationName>Alpwil</');
      expect(texts?.after).toContain('<teltsi_PrimaryLocationName>Alpwil Dorf</');
      expect(texts?.after).toBe(await exported('SFERA_SP_LONG.xml'));
      expect(store.reviewTexts('unknown.xml')).toBeUndefined();
    });

    it('reports a problem that an edit introduced, with its line in the exported file', async () => {
      await upload([JP, SP_LONG, SP_SHORT, TC]);
      const { byFile: baseline } = await store.lintJourneyFileSet();
      // The fixture JourneyProfile references SP_MISSING and constrains Ghost on purpose; nothing
      // else is wrong yet.
      expect([...baseline.values()].flat().map((problem) => problem.ruleId)).toEqual(
        FIXTURE_RULE_IDS,
      );

      store.setLocationCode('tp:SP_LONG/Alpwil', {
        countryCode: 'CH',
        primaryLocationCode: 'TOOLONGCODE',
      });

      const { byFile: problems } = await store.lintJourneyFileSet();
      expect([...problems.keys()]).toEqual([
        'SFERA_JP_TEST.xml',
        'SFERA_SP_LONG.xml',
        'SFERA_SP_SHORT.xml',
        'SFERA_TC_TEST.xml',
      ]);
      expect(problems.get('SFERA_JP_TEST.xml')).toEqual(baseline.get('SFERA_JP_TEST.xml'));
      const found = problems.get('SFERA_SP_LONG.xml') ?? [];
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
      await upload([
        new File(['<TrainCharacteristics>\n  <Unknown/>\n</TrainCharacteristics>\n'], 'tc.xml'),
        JP,
      ]);

      const problems = (await store.lintJourneyFileSet()).byFile.get('tc.xml') ?? [];

      expect(problems.length).toBeGreaterThan(0);
      expect(problems[0]).toMatchObject({ ruleId: 'schema-validation', severity: 'error' });
      expect(problems[0].line).toBeGreaterThanOrEqual(1);
      expect(problems[0].path).toBeTruthy();
    });

    it('lints the file with a special character as UTF-8', async () => {
      await upload([JP, SP_LONG, SP_SHORT, TC]);
      store.setServicePointName('tp:SP_LONG/Alpwil', 'Zürich Höngg');

      const { byFile: problems } = await store.lintJourneyFileSet();

      expect(
        problems.get('SFERA_SP_LONG.xml')?.some((problem) => problem.ruleId === 'well-formedness'),
      ).toBe(false);
    });
  });

  describe('lint', () => {
    afterEach(() => vi.useRealTimers());

    const ruleIds = () => [...(store.lint().problems?.values() ?? [])].flat().map((p) => p.ruleId);

    it('lints the Journey file set as soon as the upload is in', async () => {
      await upload([JP, SP_LONG, SP_SHORT, TC]);

      expect(store.lint().status).toBe('done');
      // The fixture JourneyProfile references SP_MISSING and constrains Ghost on purpose; nothing
      // else is wrong yet.
      expect(ruleIds()).toEqual(FIXTURE_RULE_IDS);
    });

    it('lints once, 150 ms after the last of several edits', async () => {
      await upload([JP, SP_LONG, SP_SHORT, TC]);
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      const lintJourneyFileSet = vi.spyOn(store, 'lintJourneyFileSet');

      store.setServicePointName('tp:SP_LONG/Alpwil', 'Alpwil D');
      await vi.advanceTimersByTimeAsync(100);
      store.setServicePointName('tp:SP_LONG/Alpwil', 'Alpwil Do');
      await vi.advanceTimersByTimeAsync(100);
      store.setLocationCode('tp:SP_LONG/Alpwil', {
        countryCode: 'CH',
        primaryLocationCode: 'TOOLONGCODE',
      });
      await vi.advanceTimersByTimeAsync(149);

      expect(lintJourneyFileSet).not.toHaveBeenCalled();
      expect(store.lint().status).toBe('checking');
      expect(ruleIds()).toEqual(FIXTURE_RULE_IDS);

      await vi.advanceTimersByTimeAsync(1);

      expect(lintJourneyFileSet).toHaveBeenCalledTimes(1);
      await vi.waitFor(() => expect(store.lint().status).toBe('done'));
      expect(store.lint().problems?.get('SFERA_SP_LONG.xml')).toContainEqual(
        expect.objectContaining({ ruleId: 'schema-validation', severity: 'error' }),
      );
    });

    it('drops a lint result for an older revision of the Journey file set', async () => {
      await upload([JP, SP_LONG, SP_SHORT, TC]);
      const before = store.lint().problems;
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      let finish!: (result: LintResult) => void;
      vi.spyOn(store, 'lintJourneyFileSet').mockReturnValueOnce(
        new Promise((resolve) => (finish = resolve)),
      );

      store.setServicePointName('tp:SP_LONG/Alpwil', 'Alpwil Dorf');
      await vi.advanceTimersByTimeAsync(150);
      store.setServicePointName('tp:SP_LONG/Alpwil', 'Alpwil Nord');
      finish({ byFile: new Map([['SFERA_SP_LONG.xml', []]]), journeyFileSetWide: [] });
      await vi.advanceTimersByTimeAsync(0);

      expect(store.lint()).toEqual({
        status: 'checking',
        problems: before,
        journeyFileSetProblems: [],
      });
    });

    it('says when lint itself fails', async () => {
      vi.spyOn(store, 'lintJourneyFileSet').mockRejectedValue(new Error('lint failed'));

      await upload([JP, SP_LONG, SP_SHORT, TC]);

      expect(store.lint()).toEqual({ status: 'failed', journeyFileSetProblems: [] });
    });
  });

  describe('deleting a JourneyPoint', () => {
    beforeEach(() => upload([JP, SP_LONG, SP_SHORT, TC]));

    function keys(): string[] {
      return store.journeyPoints().map((candidate) => candidate.key);
    }

    it('removes the TAF_TAP_Location of its own SegmentProfile, although another SegmentProfile has the code', async () => {
      expect(store.previewDelete('tp:SP_SHORT/Bachtal')).toEqual({});

      store.deleteJourneyPoint('tp:SP_SHORT/Bachtal');

      expect(keys()).toEqual([
        'tp:SP_LONG/Alpwil',
        'sig:SP_LONG/S1',
        'tp:SP_LONG/Bachtal',
        'sig:SP_LONG/S2',
        'sig:SP_LONG/S3',
        'sig:SP_SHORT/S1',
        'tp:SP_SHORT/Chilchberg',
      ]);
      const segmentProfile = await exported('SFERA_SP_SHORT.xml');
      expect(segmentProfile).not.toContain('TP_ID="Bachtal"');
      expect(segmentProfile).toContain(['    <SP_Areas>', '    </SP_Areas>'].join('\n'));
      expect(segmentProfile).toContain(
        ['    <SP_Points>', '', '        <TimingPoint TP_ID="Chilchberg" location="800">'].join(
          '\n',
        ),
      );
      expect(await exported('SFERA_SP_LONG.xml')).toBe(joinStartTags(longSegment));
      const journeyProfile = await exported('SFERA_JP_TEST.xml');
      expect(journeyProfile).toContain(
        [
          '            <IM_ID>1285</IM_ID>',
          '        </SP_Zone>',
          '',
          // Chilchberg is the last ServicePoint of the Journey.
          '        <TimingPointConstraints TP_StopSkipPass="Stopping_Point" TP_Information="End_of_Journey">',
          '            <TimingPointReference>',
          '                <TP_ID_Reference TP_ID="Chilchberg"/>',
        ].join('\n'),
      );
      expect(journeyProfile).not.toContain('Skipped_Stopping_Point');
      expect(journeyProfile).toContain('<TP_ID_Reference TP_ID="Bachtal"/>');
    });

    it('keeps a TAF_TAP_Location that a TimingPoint without a constraint still uses', async () => {
      expect(store.previewDelete('tp:SP_LONG/Alpwil')).toEqual({
        keptLocation: {
          countryCode: 'CH',
          primaryLocationCode: '00001',
          usedBy: { timingPointId: 'Gleisdreieck', segmentProfileId: 'SP_LONG' },
        },
      });

      store.deleteJourneyPoint('tp:SP_LONG/Alpwil');

      const segmentProfile = await exported('SFERA_SP_LONG.xml');
      expect(segmentProfile).not.toContain('TP_ID="Alpwil"');
      expect(segmentProfile).toContain(
        '<teltsi_PrimaryLocationName>Alpwil</teltsi_PrimaryLocationName>',
      );
      expect(segmentProfile).toContain('TP_ID="Gleisdreieck"');
    });

    it('removes one constraint at a time when two constraints reference the same TimingPoint', async () => {
      await upload([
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
      expect(keys().filter((key) => key === 'tp:SP_LONG/Alpwil')).toHaveLength(1);
      expect(servicePoint('tp:SP_LONG/Alpwil').stopSkipPass).toBe('Stopping_Point');
      expect(store.previewDelete('tp:SP_LONG/Alpwil')).toEqual({});

      store.deleteJourneyPoint('tp:SP_LONG/Alpwil');

      expect(servicePoint('tp:SP_LONG/Alpwil').stopSkipPass).toBe('Passing_Point');
      expect(await exported('SFERA_SP_LONG.xml')).toContain('TP_ID="Alpwil"');
      const journeyProfileAfterOne = await exported('SFERA_JP_TEST.xml');
      expect(journeyProfileAfterOne).not.toContain('TP_latestArrivalTime');
      expect(journeyProfileAfterOne.match(/TP_ID="Alpwil"/g)).toHaveLength(1);

      store.deleteJourneyPoint('tp:SP_LONG/Alpwil');

      expect(await exported('SFERA_SP_LONG.xml')).not.toContain('TP_ID="Alpwil"');
      expect(await exported('SFERA_JP_TEST.xml')).not.toContain('TP_ID="Alpwil"');
    });

    it('deletes a ServicePoint whose TAF_TAP_Location is missing', async () => {
      expect(store.previewDelete('tp:SP_SHORT/Chilchberg')).toEqual({});

      store.deleteJourneyPoint('tp:SP_SHORT/Chilchberg');

      expect(keys()).not.toContain('tp:SP_SHORT/Chilchberg');
      expect(await exported('SFERA_SP_SHORT.xml')).not.toContain('TP_ID="Chilchberg"');
      expect(await exported('SFERA_JP_TEST.xml')).not.toContain('TP_ID="Chilchberg"');
    });

    it('deletes a Signal from its SegmentProfile only', async () => {
      store.deleteJourneyPoint('sig:SP_LONG/S2');

      expect(keys()).toEqual([
        'tp:SP_LONG/Alpwil',
        'sig:SP_LONG/S1',
        'tp:SP_LONG/Bachtal',
        'sig:SP_LONG/S3',
        'sig:SP_SHORT/S1',
        'tp:SP_SHORT/Bachtal',
        'tp:SP_SHORT/Chilchberg',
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

    it('shrinks SP_Length to the new last location plus the end gap when the last JourneyPoint leaves', async () => {
      store.deleteJourneyPoint('tp:SP_SHORT/Chilchberg');

      expect(store.segmentViewBoundaries()[2].length).toBe('700.0');
      expect(servicePoint('tp:SP_SHORT/Bachtal').location).toBe(500);
      expect(await exported('SFERA_SP_SHORT.xml')).toContain('SP_Length="700.0"');
    });

    it('never shrinks SP_Length below the largest location of UnmodeledContent', async () => {
      store.clear();
      await upload([JP_KALTBRUNN, SP_KALTBRUNN]);

      store.deleteJourneyPoint('sig:2029_24_Kaltbrunn/G825');

      expect(store.segmentViewBoundaries()[0].length).toBe('10160.0');
      expect(signal('sig:2029_24_Kaltbrunn/B3').location).toBe(0);
    });

    it('keeps the SP_Length of an emptied SegmentProfile', () => {
      store.deleteJourneyPoint('tp:SP_SHORT/Chilchberg');
      store.deleteJourneyPoint('tp:SP_SHORT/Bachtal');
      expect(store.segmentViewBoundaries()[2].length).toBe('500.0');

      store.deleteJourneyPoint('sig:SP_SHORT/S1');

      expect(keys()).toHaveLength(5);
      expect(store.segmentViewBoundaries()[2].length).toBe('500.0');
    });

    it('keeps an emptied SP_Points', async () => {
      for (const key of ['sig:SP_SHORT/S1', 'tp:SP_SHORT/Bachtal', 'tp:SP_SHORT/Chilchberg']) {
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

      expect(store.previewDelete('tp:SP_LONG/Nowhere')).toBeUndefined();
      store.deleteJourneyPoint('tp:SP_LONG/Nowhere');

      expect(store.journeyPoints()).toHaveLength(8);
      expect(await unzip(store.exportArchive().blob)).toEqual(before);
    });
  });

  describe('export archive', () => {
    it('is named journey.zip without a JourneyProfile', async () => {
      await upload([SP_LONG, TC]);

      expect(store.exportArchive().fileName).toBe('journey.zip');
    });

    it('leaves skipped files out', async () => {
      await upload([BROKEN, TC, MESSAGE]);

      expect(Object.keys(await unzip(store.exportArchive().blob))).toEqual(['SFERA_TC_TEST.xml']);
    });

    it('zips every uploaded file under its uploaded name, named after the JourneyProfile', async () => {
      await upload([SP_SHORT, TC, JP, SP_LONG]);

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
      await upload([JP, SP_LONG, SP_SHORT, TC]);

      expect(await unzip(store.exportArchive().blob)).toEqual({
        'SFERA_JP_TEST.xml': joinStartTags(journeyProfile),
        'SFERA_SP_LONG.xml': joinStartTags(longSegment),
        'SFERA_SP_SHORT.xml': joinStartTags(shortSegment),
        'SFERA_TC_TEST.xml': joinStartTags(trainCharacteristics),
      });
    });
  });
});

/** A `SFERA_G2B_ReplyMessage` that carries the given elements, without their XML declarations. */
function reply(fileName: string, ...payload: string[]): File {
  const elements = payload.map((element) => element.replace(/^<\?xml[^?]*\?>\s*/, ''));
  return new File(
    [
      '<?xml version="1.0" encoding="UTF-8"?>\n<SFERA_G2B_ReplyMessage>\n' +
        '  <MessageHeader SFERA_version="4.00"/>\n  <G2B_ReplyPayload>\n' +
        elements.join('\n') +
        '\n  </G2B_ReplyPayload>\n</SFERA_G2B_ReplyMessage>\n',
    ],
    fileName,
  );
}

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
