import { TestBed } from '@angular/core/testing';
import testJourneyProfile from './fixtures/SFERA_JP_TEST.xml' with { loader: 'text' };
import timesJourneyProfile from './fixtures/SFERA_JP_TIMES.xml' with { loader: 'text' };
import longSegment from './fixtures/SFERA_SP_LONG.xml' with { loader: 'text' };
import shortSegment from './fixtures/SFERA_SP_SHORT.xml' with { loader: 'text' };
import curvesTrainCharacteristics from './fixtures/SFERA_TC_CURVES.xml' with { loader: 'text' };
import testTrainCharacteristics from './fixtures/SFERA_TC_TEST.xml' with { loader: 'text' };
import type { TrainCharacteristicsRange } from '../domain';
import { WorkspaceStore } from './workspace-store';

const SP_LONG = new File([longSegment], 'SFERA_SP_LONG.xml');
const SP_SHORT = new File([shortSegment], 'SFERA_SP_SHORT.xml');
const TC_TEST = new File([testTrainCharacteristics], 'SFERA_TC_TEST.xml');
const TC_CURVES = new File([curvesTrainCharacteristics], 'SFERA_TC_CURVES.xml');

const REF_TEST =
  '<TrainCharacteristicsRef TC_ID="TC_TEST" TC_VersionMajor="1" TC_VersionMinor="0" location="0"><TC_RU_ID>1285</TC_RU_ID></TrainCharacteristicsRef>';
const REF_CURVES =
  '<TrainCharacteristicsRef TC_ID="TC_CURVES" TC_VersionMajor="2" location="0"><TC_RU_ID>1285</TC_RU_ID></TrainCharacteristicsRef>';

/**
 * The JourneyProfile with times and its two SegmentProfileReferences, SP_LONG and SP_SHORT, with
 * the given refs at the end of each. It has none of its own.
 */
function journeyProfile(refs: readonly [string, string]): File {
  let index = 0;
  const text = timesJourneyProfile.replace(
    /<\/SegmentProfileReference>/g,
    (end) => `${refs[index++]}${end}`,
  );
  return new File([text], 'SFERA_JP_TIMES.xml');
}

describe('WorkspaceStore TrainCharacteristics view', () => {
  let store: WorkspaceStore;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [WorkspaceStore] });
    store = TestBed.inject(WorkspaceStore);
  });

  async function load(files: readonly File[]): Promise<void> {
    await store.stageUpload(files);
    await store.confirmUpload();
  }

  function text(fileName: string): string {
    return store.journeyFileText(fileName) ?? '';
  }

  function range(index: number): TrainCharacteristicsRange {
    const found = store.trainCharacteristicsRanges()[index];
    if (!found) {
      throw new Error(`No range ${index}`);
    }
    return found;
  }

  describe('reading the ranges', () => {
    it('gives one range over the whole Journey for a ref on the first SegmentProfileReference', async () => {
      await load([new File([testJourneyProfile], 'SFERA_JP_TEST.xml'), SP_LONG, SP_SHORT, TC_TEST]);

      expect(store.trainCharacteristicsRanges()).toEqual([
        {
          kind: 'referenced',
          start: 0,
          end: 3,
          ref: { id: 'TC_TEST', versionMajor: '1', versionMinor: '0', ruId: '1285' },
          fileName: 'SFERA_TC_TEST.xml',
        },
      ]);
    });

    it('gives one range for a ref that repeats on every SegmentProfileReference', async () => {
      await load([journeyProfile([REF_TEST, REF_TEST]), SP_LONG, SP_SHORT, TC_TEST]);

      expect(store.trainCharacteristicsRanges()).toMatchObject([
        { kind: 'referenced', start: 0, end: 2, fileName: 'SFERA_TC_TEST.xml' },
      ]);
    });

    it('starts a new range where a ref names another TrainCharacteristics', async () => {
      await load([journeyProfile([REF_TEST, REF_CURVES]), SP_LONG, SP_SHORT, TC_TEST, TC_CURVES]);

      expect(store.trainCharacteristicsRanges()).toMatchObject([
        { kind: 'referenced', start: 0, end: 1, fileName: 'SFERA_TC_TEST.xml' },
        { kind: 'referenced', start: 1, end: 2, fileName: 'SFERA_TC_CURVES.xml' },
      ]);
    });

    it('gives the SegmentProfileReferences before the first ref an uncovered range', async () => {
      await load([journeyProfile(['', REF_CURVES]), SP_LONG, SP_SHORT, TC_CURVES]);

      expect(store.trainCharacteristicsRanges()).toMatchObject([
        { kind: 'uncovered', start: 0, end: 1 },
        { kind: 'referenced', start: 1, end: 2, fileName: 'SFERA_TC_CURVES.xml' },
      ]);
    });

    it('gives a JourneyProfile without a ref one uncovered range', async () => {
      await load([journeyProfile(['', '']), SP_LONG, SP_SHORT]);

      expect(store.trainCharacteristicsRanges()).toEqual([{ kind: 'uncovered', start: 0, end: 2 }]);
    });

    it('leaves a ref to a missing file unresolved', async () => {
      await load([journeyProfile([REF_TEST, '']), SP_LONG, SP_SHORT, TC_CURVES]);

      expect(store.trainCharacteristicsRanges()).toEqual([
        {
          kind: 'referenced',
          start: 0,
          end: 2,
          ref: { id: 'TC_TEST', versionMajor: '1', versionMinor: '0', ruId: '1285' },
        },
      ]);
    });

    it('resolves a ref without a minor version, and one with minor version 0 to a file without one', async () => {
      const curvesWithMinor = REF_CURVES.replace(
        'TC_VersionMajor="2"',
        'TC_VersionMajor="2" TC_VersionMinor="0"',
      );
      await load([journeyProfile([curvesWithMinor, '']), SP_LONG, SP_SHORT, TC_CURVES]);

      expect(range(0)).toMatchObject({ fileName: 'SFERA_TC_CURVES.xml' });
    });

    it('reads the identity, the TC_RU_ID and the TC_Features attributes of each TrainCharacteristics', async () => {
      await load([journeyProfile(['', '']), SP_LONG, SP_SHORT, TC_TEST, TC_CURVES]);

      expect(store.trainCharacteristics()).toEqual([
        {
          fileName: 'SFERA_TC_CURVES.xml',
          id: 'TC_CURVES',
          versionMajor: '2',
          ruId: '1285',
          features: {
            trainLength: '300',
            NC_Train: 'Passenger_Train',
            brakingReactionTime: 'PT2M30S',
          },
        },
        {
          fileName: 'SFERA_TC_TEST.xml',
          id: 'TC_TEST',
          versionMajor: '1',
          versionMinor: '0',
          ruId: '1285',
          features: {
            trainCategoryCode: 'N',
            brakedWeightPercentage: '150',
            trainLength: '150',
            trainMaxSpeed: '140',
          },
        },
      ]);
    });
  });

  describe('editing values', () => {
    beforeEach(async () => {
      await load([journeyProfile([REF_CURVES, '']), SP_LONG, SP_SHORT, TC_CURVES]);
    });

    function features(): string {
      return /<TC_Features[^>]*>/.exec(text('SFERA_TC_CURVES.xml'))?.[0] ?? '';
    }

    it('sets an attribute and keeps the others and the child elements', () => {
      store.setTrainCharacteristicsValue('SFERA_TC_CURVES.xml', 'trainMaxSpeed', '120');

      expect(features()).toBe(
        '<TC_Features trainLength="300" NC_Train="Passenger_Train" brakingReactionTime="PT2M30S" trainMaxSpeed="120">',
      );
      expect(text('SFERA_TC_CURVES.xml')).toContain('<NSP_GroupName>curves</NSP_GroupName>');
      expect(store.trainCharacteristics()[0].features.trainMaxSpeed).toBe('120');
    });

    it('changes an attribute in place', () => {
      store.setTrainCharacteristicsValue('SFERA_TC_CURVES.xml', 'trainLength', '320');

      expect(features()).toContain('trainLength="320" NC_Train');
    });

    it('removes an attribute when the value is empty', () => {
      store.setTrainCharacteristicsValue('SFERA_TC_CURVES.xml', 'NC_Train', '');

      expect(features()).toBe('<TC_Features trainLength="300" brakingReactionTime="PT2M30S">');
      expect(store.trainCharacteristics()[0].features).not.toHaveProperty('NC_Train');
    });

    it('stores each kind of value as given, and keeps the child elements', () => {
      store.setTrainCharacteristicsValue('SFERA_TC_CURVES.xml', 'brakingReactionTime', 'PT45S');
      store.setTrainCharacteristicsValue(
        'SFERA_TC_CURVES.xml',
        'NC_Train',
        'Freight_Train_G_Position',
      );
      store.setTrainCharacteristicsValue('SFERA_TC_CURVES.xml', 'brakedWeightPercentage', '150.5');

      expect(features()).toBe(
        '<TC_Features trainLength="300" NC_Train="Freight_Train_G_Position" brakingReactionTime="PT45S" brakedWeightPercentage="150.5">',
      );
      expect(text('SFERA_TC_CURVES.xml')).toContain('<NSP_GroupName>curves</NSP_GroupName>');
    });

    it('sets the text of TC_RU_ID', () => {
      store.setTrainCharacteristicsValue('SFERA_TC_CURVES.xml', 'ruId', ' 0085 ');

      expect(text('SFERA_TC_CURVES.xml')).toContain('<TC_RU_ID>0085</TC_RU_ID>');
      expect(store.trainCharacteristics()[0].ruId).toBe('0085');
    });

    it('changes nothing in the JourneyProfile', () => {
      const before = text('SFERA_JP_TIMES.xml');

      store.setTrainCharacteristicsValue('SFERA_TC_CURVES.xml', 'trainLength', '320');

      expect(text('SFERA_JP_TIMES.xml')).toBe(before);
    });
  });

  describe('creating the TrainCharacteristics of an UnresolvedReference', () => {
    it('creates it with the identity of the ref, which resolves the range', async () => {
      await load([journeyProfile([REF_TEST, '']), SP_LONG, SP_SHORT]);
      const before = text('SFERA_JP_TIMES.xml');

      store.createTrainCharacteristics(range(0));

      expect(range(0)).toMatchObject({ kind: 'referenced', fileName: 'TC_TEST_v1.0.xml' });
      expect(text('TC_TEST_v1.0.xml')).toBe(
        [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<TrainCharacteristics TC_ID="TC_TEST" TC_VersionMajor="1" TC_VersionMinor="0">',
          '    <TC_RU_ID>1285</TC_RU_ID>',
          '    <TC_Features/>',
          '</TrainCharacteristics>',
          '',
        ].join('\n'),
      );
      expect(text('SFERA_JP_TIMES.xml')).toBe(before);
      expect(store.reviewTexts('TC_TEST_v1.0.xml')?.before).toBe('');
    });

    it('leaves out the minor version when the ref has none', async () => {
      await load([journeyProfile([REF_CURVES, '']), SP_LONG, SP_SHORT]);

      store.createTrainCharacteristics(range(0));

      expect(text('TC_CURVES_v2.xml')).toContain(
        '<TrainCharacteristics TC_ID="TC_CURVES" TC_VersionMajor="2">',
      );
      expect(range(0)).toMatchObject({ fileName: 'TC_CURVES_v2.xml' });
    });
  });

  describe('creating for an uncovered range', () => {
    it('creates a TrainCharacteristics with a new TC_ID and refers to it from the first SegmentProfileReference of the range', async () => {
      await load([journeyProfile(['', REF_CURVES]), SP_LONG, SP_SHORT, TC_CURVES]);

      store.createTrainCharacteristics(range(0));

      const created = store.trainCharacteristics().find((tc) => tc.id !== 'TC_CURVES');
      expect(created).toMatchObject({
        versionMajor: '0',
        versionMinor: '0',
        ruId: '1285',
        features: {},
      });
      expect(created?.id).toMatch(/^TC_[A-Za-z0-9]{20}$/);
      expect(store.trainCharacteristicsRanges()).toMatchObject([
        { kind: 'referenced', start: 0, end: 1, fileName: created?.fileName },
        { kind: 'referenced', start: 1, end: 2, fileName: 'SFERA_TC_CURVES.xml' },
      ]);
    });

    it('puts the ref after the constraints and before ChangeReason', async () => {
      await load([journeyProfile(['<ChangeReason>x</ChangeReason>', '']), SP_LONG, SP_SHORT]);

      store.createTrainCharacteristics(range(0));

      const id = store.trainCharacteristics()[0].id;
      expect(text('SFERA_JP_TIMES.xml')).toMatch(
        new RegExp(
          `</TimingPointConstraints>\\s*<TrainCharacteristicsRef TC_ID="${id}" TC_VersionMajor="0" TC_VersionMinor="0" location="0">\\s*<TC_RU_ID/>\\s*</TrainCharacteristicsRef>\\s*<ChangeReason>`,
        ),
      );
    });

    it('creates one even though the Journey file set already has a TrainCharacteristics', async () => {
      await load([journeyProfile(['', '']), SP_LONG, SP_SHORT, TC_TEST]);

      store.createTrainCharacteristics(range(0));

      expect(store.trainCharacteristics()).toHaveLength(2);
      expect(range(0)).toMatchObject({ kind: 'referenced', start: 0, end: 2 });
      expect(range(0)).toHaveProperty('fileName');
    });
  });

  describe('uploading for an uncovered range', () => {
    beforeEach(async () => {
      await load([journeyProfile(['', '']), SP_LONG, SP_SHORT]);
    });

    it('refers to the uploaded TrainCharacteristics from the first SegmentProfileReference of the range', async () => {
      store.awaitTrainCharacteristicsUpload(range(0));
      await load([TC_TEST]);

      expect(store.trainCharacteristicsRanges()).toEqual([
        {
          kind: 'referenced',
          start: 0,
          end: 2,
          ref: { id: 'TC_TEST', versionMajor: '1', versionMinor: '0', ruId: '1285' },
          fileName: 'SFERA_TC_TEST.xml',
        },
      ]);
    });

    it('takes the first new one by file name when the upload brings several', async () => {
      store.awaitTrainCharacteristicsUpload(range(0));
      await load([TC_TEST, TC_CURVES]);

      expect(range(0)).toMatchObject({ fileName: 'SFERA_TC_CURVES.xml' });
    });

    it('adds no ref when the upload is discarded, nor for a later upload', async () => {
      store.awaitTrainCharacteristicsUpload(range(0));
      await store.stageUpload([TC_TEST]);
      store.discardUpload();
      await load([TC_CURVES]);

      expect(store.trainCharacteristicsRanges()).toEqual([{ kind: 'uncovered', start: 0, end: 2 }]);
    });

    it('adds no ref for an upload from a hollow line, whose ref exists', async () => {
      store.clear();
      await load([journeyProfile([REF_TEST, '']), SP_LONG, SP_SHORT]);
      const before = text('SFERA_JP_TIMES.xml');

      store.awaitTrainCharacteristicsUpload(range(0));
      await load([TC_TEST]);

      expect(text('SFERA_JP_TIMES.xml')).toBe(before);
      expect(range(0)).toMatchObject({ kind: 'referenced', fileName: 'SFERA_TC_TEST.xml' });
    });

    it('adds no ref when the upload brings no new TrainCharacteristics', async () => {
      store.awaitTrainCharacteristicsUpload(range(0));
      await load([SP_SHORT]);
      await load([TC_TEST]);

      expect(store.trainCharacteristicsRanges()).toEqual([{ kind: 'uncovered', start: 0, end: 2 }]);
    });
  });
});
