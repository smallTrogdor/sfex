import { TestBed } from '@angular/core/testing';
import { createEmptyFixture, type FixtureJourney, type TimelinePointId } from '../domain';
import {
  FixtureStore,
  FixtureStoreNotFoundError,
  SegmentReferencesPointError,
} from './fixture-store';

function createStore(): FixtureStore {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [FixtureStore] });
  return TestBed.inject(FixtureStore);
}

const asId = (value: string) => value as TimelinePointId;

describe('FixtureStore', () => {
  describe('initial state', () => {
    it('starts with an empty fixture, matching createEmptyFixture', () => {
      const store = createStore();

      expect(store.trainConfig()).toEqual(createEmptyFixture().trainConfig);
      expect(store.timeline()).toEqual([]);
      expect(store.segments()).toEqual([]);
      expect(store.timelineById().size).toBe(0);
      expect(store.orderedTimeline()).toEqual([]);
    });
  });

  describe('train configuration commands', () => {
    it('merges patches into the train config without replacing unrelated fields', () => {
      const store = createStore();

      store.updateTrainConfig({ trainLength: 220, ruId: '1285' });

      expect(store.trainConfig().trainLength).toBe(220);
      expect(store.trainConfig().ruId).toBe('1285');
      expect(store.trainConfig().versions).toEqual({
        segmentProfile: { major: 3, minor: 0 },
        trainCharacteristics: { major: 1, minor: 0 },
      });
    });

    it('adds brake series as deep copies', () => {
      const store = createStore();
      const definition = { trainSeries: 'A', brakedWeightPercentage: 100 };

      store.addAvailableBrakeSeries(definition);
      definition.brakedWeightPercentage = 0;

      expect(store.trainConfig().availableBrakeSeries).toEqual([
        { trainSeries: 'A', brakedWeightPercentage: 100 },
      ]);
    });

    it('removes a brake series by index', () => {
      const store = createStore();
      store.addAvailableBrakeSeries({ trainSeries: 'A', brakedWeightPercentage: 100 });
      store.addAvailableBrakeSeries({ trainSeries: 'D', brakedWeightPercentage: 115 });

      store.removeAvailableBrakeSeries(0);

      expect(store.trainConfig().availableBrakeSeries).toEqual([
        { trainSeries: 'D', brakedWeightPercentage: 115 },
      ]);
    });

    it('throws when removing a brake series at an out-of-range index', () => {
      const store = createStore();

      expect(() => store.removeAvailableBrakeSeries(0)).toThrow(FixtureStoreNotFoundError);
    });
  });

  describe('timeline commands', () => {
    it('generates ids inside the store and returns them from addTimelinePoint', () => {
      const store = createStore();

      const first = store.addTimelinePoint({
        kind: 'servicePoint',
        kilometre: [0],
        abbreviation: 'Olten',
      });
      const second = store.addTimelinePoint({
        kind: 'signal',
        kilometre: [1],
      });

      expect(first).not.toBe(second);
      expect(store.timeline().map((point) => point.id)).toEqual([first, second]);
      expect(store.timelineById().get(first)?.kind).toBe('servicePoint');
    });

    it('stores added points as deep copies', () => {
      const store = createStore();
      const payload = { kind: 'servicePoint' as const, kilometre: [0], abbreviation: 'Olten' };

      store.addTimelinePoint(payload);
      payload.kilometre.push(999);

      expect(store.timeline()[0].kilometre).toEqual([0]);
    });

    it('patches a timeline point without touching its id or kind', () => {
      const store = createStore();
      const id = store.addTimelinePoint({
        kind: 'servicePoint',
        kilometre: [0],
        abbreviation: 'Olten',
      });

      store.updateTimelinePoint(id, { abbreviation: 'Aarau', kilometre: [5] });

      const point = store.timeline()[0];
      expect(point).toEqual({ id, kind: 'servicePoint', kilometre: [5], abbreviation: 'Aarau' });
    });

    it('throws when updating a point that does not exist', () => {
      const store = createStore();

      expect(() => store.updateTimelinePoint(asId('missing'), { kilometre: [1] })).toThrow(
        FixtureStoreNotFoundError,
      );
    });

    it('removes a timeline point', () => {
      const store = createStore();
      const first = store.addTimelinePoint({ kind: 'servicePoint', kilometre: [0] });
      const second = store.addTimelinePoint({ kind: 'signal', kilometre: [1] });

      store.removeTimelinePoint(first);

      expect(store.timeline().map((point) => point.id)).toEqual([second]);
    });

    it('refuses to remove a point referenced by a segment', () => {
      const store = createStore();
      const start = store.addTimelinePoint({ kind: 'servicePoint', kilometre: [0] });
      const end = store.addTimelinePoint({ kind: 'servicePoint', kilometre: [10] });
      store.addSegment({ kind: 'bracketStation', startPointId: start, endPointId: end });

      expect(() => store.removeTimelinePoint(start)).toThrow(SegmentReferencesPointError);
      expect(store.timeline()).toHaveLength(2);
    });

    it('moveTimelinePoint shifts the point by delta and keeps other points stable', () => {
      const store = createStore();
      const a = store.addTimelinePoint({ kind: 'servicePoint', kilometre: [0] });
      const b = store.addTimelinePoint({ kind: 'signal', kilometre: [1] });
      const c = store.addTimelinePoint({ kind: 'servicePoint', kilometre: [2] });

      store.moveTimelinePoint(b, -1);

      expect(store.timeline().map((point) => point.id)).toEqual([b, a, c]);
    });

    it('moveTimelinePoint throws when the destination leaves the timeline', () => {
      const store = createStore();
      const id = store.addTimelinePoint({ kind: 'servicePoint', kilometre: [0] });

      expect(() => store.moveTimelinePoint(id, 1)).toThrow(FixtureStoreNotFoundError);
    });

    it('reorderTimelinePoint moves a point to an absolute index', () => {
      const store = createStore();
      const a = store.addTimelinePoint({ kind: 'servicePoint', kilometre: [0] });
      const b = store.addTimelinePoint({ kind: 'signal', kilometre: [1] });
      const c = store.addTimelinePoint({ kind: 'servicePoint', kilometre: [2] });

      store.reorderTimelinePoint(a, 2);

      expect(store.timeline().map((point) => point.id)).toEqual([b, c, a]);
    });

    it('keeps segment endpoints valid across reorders (point ids are stable)', () => {
      const store = createStore();
      const start = store.addTimelinePoint({
        kind: 'servicePoint',
        kilometre: [0],
        abbreviation: 'Olten',
      });
      const middle = store.addTimelinePoint({ kind: 'signal', kilometre: [5] });
      const end = store.addTimelinePoint({
        kind: 'servicePoint',
        kilometre: [10],
        abbreviation: 'Aarau',
      });
      store.addSegment({ kind: 'bracketStation', startPointId: start, endPointId: end });

      store.reorderTimelinePoint(middle, 2);

      expect(store.segments()[0]).toEqual({
        kind: 'bracketStation',
        startPointId: start,
        endPointId: end,
      });
      expect(store.timeline().map((point) => point.id)).toEqual([start, end, middle]);
    });
  });

  describe('segment commands', () => {
    function setupTwoPoints(): {
      store: FixtureStore;
      start: TimelinePointId;
      end: TimelinePointId;
    } {
      const store = createStore();
      const start = store.addTimelinePoint({
        kind: 'servicePoint',
        kilometre: [0],
        abbreviation: 'Olten',
      });
      const end = store.addTimelinePoint({
        kind: 'servicePoint',
        kilometre: [10],
        abbreviation: 'Aarau',
      });
      return { store, start, end };
    }

    it('adds a segment as a deep copy', () => {
      const { store, start, end } = setupTwoPoints();
      const segment = {
        kind: 'additionalSpeedRestriction' as const,
        startPointId: start,
        endPointId: end,
        speed: 40,
      };

      store.addSegment(segment);
      segment.speed = 999;

      expect(store.segments()).toEqual([
        {
          kind: 'additionalSpeedRestriction',
          startPointId: start,
          endPointId: end,
          speed: 40,
        },
      ]);
    });

    it('refuses to add a segment that references an unknown point', () => {
      const { store, start } = setupTwoPoints();

      expect(() =>
        store.addSegment({
          kind: 'bracketStation',
          startPointId: start,
          endPointId: asId('missing'),
        }),
      ).toThrow(FixtureStoreNotFoundError);
    });

    it('updates a segment through a patch', () => {
      const { store, start, end } = setupTwoPoints();
      store.addSegment({
        kind: 'additionalSpeedRestriction',
        startPointId: start,
        endPointId: end,
        speed: 40,
      });

      store.updateSegment(0, { speed: 60, reason: 'maintenance' });

      expect(store.segments()[0]).toEqual({
        kind: 'additionalSpeedRestriction',
        startPointId: start,
        endPointId: end,
        speed: 60,
        reason: 'maintenance',
      });
    });

    it('refuses to update a segment to point at an unknown endpoint', () => {
      const { store, start, end } = setupTwoPoints();
      store.addSegment({ kind: 'bracketStation', startPointId: start, endPointId: end });

      expect(() => store.updateSegment(0, { endPointId: asId('missing') })).toThrow(
        FixtureStoreNotFoundError,
      );
    });

    it('removes a segment by index', () => {
      const { store, start, end } = setupTwoPoints();
      store.addSegment({ kind: 'bracketStation', startPointId: start, endPointId: end });
      store.addSegment({
        kind: 'additionalSpeedRestriction',
        startPointId: start,
        endPointId: end,
        speed: 40,
      });

      store.removeSegment(0);

      expect(store.segments().map((segment) => segment.kind)).toEqual([
        'additionalSpeedRestriction',
      ]);
    });

    it('pointIsReferenced reports whether any segment uses the point', () => {
      const { store, start, end } = setupTwoPoints();
      expect(store.pointIsReferenced(start)).toBe(false);

      store.addSegment({ kind: 'bracketStation', startPointId: start, endPointId: end });

      expect(store.pointIsReferenced(start)).toBe(true);
      expect(store.pointIsReferenced(end)).toBe(true);
    });
  });

  describe('replaceFixture', () => {
    it('clones the incoming fixture and resets the id counter beyond the highest existing id', () => {
      const store = createStore();
      const incoming: FixtureJourney = {
        trainConfig: {
          ...createEmptyFixture().trainConfig,
          trainIdentification: {
            otn: { company: '1085', operationalTrainNumber: '1513', startDate: '2024-01-01' },
          },
        },
        timeline: [
          { id: asId('tp-5'), kind: 'servicePoint', kilometre: [0], abbreviation: 'Olten' },
        ],
        segments: [],
      };

      store.replaceFixture(incoming);
      incoming.timeline.push({
        id: asId('tp-99'),
        kind: 'signal',
        kilometre: [1],
      });

      expect(store.timeline().map((point) => point.id)).toEqual([asId('tp-5')]);

      const nextId = store.addTimelinePoint({ kind: 'signal', kilometre: [2] });
      expect(nextId).toBe(asId('tp-6'));
    });
  });
});
