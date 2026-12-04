import { TestBed } from '@angular/core/testing';
import { createEmptyJourney, type Journey } from '../domain';
import {
  ReferenceInUseError,
  WorkspaceStore,
  WorkspaceStoreNotFoundError,
} from './workspace-store';

function createStore(): WorkspaceStore {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [WorkspaceStore] });
  return TestBed.inject(WorkspaceStore);
}

describe('WorkspaceStore', () => {
  describe('initial state', () => {
    it('starts with an empty Journey and an empty route', () => {
      const store = createStore();

      expect(store.journeyProfile()).toEqual({ segmentProfileReferences: [] });
      expect(store.segmentProfiles()).toEqual([]);
      expect(store.trainCharacteristics()).toEqual([]);
      expect(store.segmentProfileReferences()).toEqual([]);
    });

    it('exposes the same reference as the journey profile from the derived route signal', () => {
      const store = createStore();

      expect(store.segmentProfileReferences()).toBe(
        store.journeyProfile().segmentProfileReferences,
      );
    });
  });

  describe('SegmentProfile library commands', () => {
    it('adds a SegmentProfile as a deep copy', () => {
      const store = createStore();
      const definition = { id: 'sp-1', majorVersion: '01', minorVersion: '002' };

      store.addSegmentProfile(definition);
      definition.majorVersion = 'mutated';

      expect(store.segmentProfiles()).toEqual([
        { id: 'sp-1', majorVersion: '01', minorVersion: '002' },
      ]);
    });

    it('updates an existing SegmentProfile through a patch', () => {
      const store = createStore();
      store.addSegmentProfile({ id: 'sp-1', majorVersion: '01', minorVersion: '002' });

      store.updateSegmentProfile('sp-1', { minorVersion: '003' });

      expect(store.segmentProfiles()).toEqual([
        { id: 'sp-1', majorVersion: '01', minorVersion: '003' },
      ]);
    });

    it('throws when updating a SegmentProfile that does not exist', () => {
      const store = createStore();

      expect(() => store.updateSegmentProfile('missing', { minorVersion: '003' })).toThrow(
        WorkspaceStoreNotFoundError,
      );
    });

    it('deletes a SegmentProfile when it has no references', () => {
      const store = createStore();
      store.addSegmentProfile({ id: 'sp-1' });
      store.addSegmentProfile({ id: 'sp-2' });

      store.deleteSegmentProfile('sp-1');

      expect(store.segmentProfiles()).toEqual([{ id: 'sp-2' }]);
    });
  });

  describe('TrainCharacteristics library commands', () => {
    it('adds TrainCharacteristics as a deep copy', () => {
      const store = createStore();
      const definition = { id: 'tc-1', majorVersion: '01', minorVersion: '002' };

      store.addTrainCharacteristics(definition);
      definition.minorVersion = 'mutated';

      expect(store.trainCharacteristics()).toEqual([
        { id: 'tc-1', majorVersion: '01', minorVersion: '002' },
      ]);
    });

    it('updates existing TrainCharacteristics through a patch', () => {
      const store = createStore();
      store.addTrainCharacteristics({ id: 'tc-1', majorVersion: '01' });

      store.updateTrainCharacteristics('tc-1', { minorVersion: '002' });

      expect(store.trainCharacteristics()).toEqual([
        { id: 'tc-1', majorVersion: '01', minorVersion: '002' },
      ]);
    });

    it('throws when updating TrainCharacteristics that do not exist', () => {
      const store = createStore();

      expect(() => store.updateTrainCharacteristics('missing', { minorVersion: '002' })).toThrow(
        WorkspaceStoreNotFoundError,
      );
    });

    it('deletes TrainCharacteristics when they are not referenced', () => {
      const store = createStore();
      store.addTrainCharacteristics({ id: 'tc-1' });
      store.addTrainCharacteristics({ id: 'tc-2' });

      store.deleteTrainCharacteristics('tc-1');

      expect(store.trainCharacteristics()).toEqual([{ id: 'tc-2' }]);
    });
  });

  describe('Route commands', () => {
    it('appends a SegmentProfileReference with an empty TrainCharacteristicsRef list', () => {
      const store = createStore();

      store.appendSegmentProfileReference('sp-1');
      store.appendSegmentProfileReference('sp-2');

      expect(store.segmentProfileReferences()).toEqual([
        { targetId: 'sp-1', trainCharacteristicsRefs: [] },
        { targetId: 'sp-2', trainCharacteristicsRefs: [] },
      ]);
    });

    it('changes the target of an existing SegmentProfileReference', () => {
      const store = createStore();
      store.appendSegmentProfileReference('sp-1');
      store.appendSegmentProfileReference('sp-2');

      store.changeSegmentProfileReferenceTarget(1, 'sp-3');

      expect(store.segmentProfileReferences()).toEqual([
        { targetId: 'sp-1', trainCharacteristicsRefs: [] },
        { targetId: 'sp-3', trainCharacteristicsRefs: [] },
      ]);
    });

    it('throws when retargeting a reference at an out-of-range index', () => {
      const store = createStore();
      store.appendSegmentProfileReference('sp-1');

      expect(() => store.changeSegmentProfileReferenceTarget(2, 'sp-9')).toThrow(
        WorkspaceStoreNotFoundError,
      );
    });

    it('moves a SegmentProfileReference by the given delta', () => {
      const store = createStore();
      store.appendSegmentProfileReference('sp-1');
      store.appendSegmentProfileReference('sp-2');
      store.appendSegmentProfileReference('sp-3');

      store.moveSegmentProfileReference(0, 2);

      expect(store.segmentProfileReferences().map((r) => r.targetId)).toEqual([
        'sp-2',
        'sp-3',
        'sp-1',
      ]);
    });

    it('throws when moving a reference out of range', () => {
      const store = createStore();
      store.appendSegmentProfileReference('sp-1');
      store.appendSegmentProfileReference('sp-2');

      expect(() => store.moveSegmentProfileReference(0, -1)).toThrow(WorkspaceStoreNotFoundError);
      expect(() => store.moveSegmentProfileReference(1, 1)).toThrow(WorkspaceStoreNotFoundError);
      expect(() => store.moveSegmentProfileReference(5, 0)).toThrow(WorkspaceStoreNotFoundError);
    });

    it('removes a SegmentProfileReference by index', () => {
      const store = createStore();
      store.appendSegmentProfileReference('sp-1');
      store.appendSegmentProfileReference('sp-2');
      store.appendSegmentProfileReference('sp-3');

      store.removeSegmentProfileReference(1);

      expect(store.segmentProfileReferences().map((r) => r.targetId)).toEqual(['sp-1', 'sp-3']);
    });

    it('throws when removing a reference at an invalid index', () => {
      const store = createStore();

      expect(() => store.removeSegmentProfileReference(0)).toThrow(WorkspaceStoreNotFoundError);
    });
  });

  describe('TrainCharacteristicsRef commands', () => {
    it('adds a TrainCharacteristicsRef to a specific occurrence as a deep copy', () => {
      const store = createStore();
      store.appendSegmentProfileReference('sp-1');
      const ref = { targetId: 'tc-1', majorVersion: '01' };

      store.addTrainCharacteristicsRef(0, ref);
      ref.majorVersion = 'mutated';

      expect(store.segmentProfileReferences()[0].trainCharacteristicsRefs).toEqual([
        { targetId: 'tc-1', majorVersion: '01' },
      ]);
    });

    it('updates a TrainCharacteristicsRef through a patch', () => {
      const store = createStore();
      store.appendSegmentProfileReference('sp-1');
      store.addTrainCharacteristicsRef(0, { targetId: 'tc-1' });

      store.updateTrainCharacteristicsRef(0, 0, { majorVersion: '02' });

      expect(store.segmentProfileReferences()[0].trainCharacteristicsRefs).toEqual([
        { targetId: 'tc-1', majorVersion: '02' },
      ]);
    });

    it('throws when the TrainCharacteristicsRef index is out of range', () => {
      const store = createStore();
      store.appendSegmentProfileReference('sp-1');

      expect(() => store.updateTrainCharacteristicsRef(0, 0, { majorVersion: '02' })).toThrow(
        WorkspaceStoreNotFoundError,
      );
    });

    it('throws when the enclosing SegmentProfileReference index is out of range', () => {
      const store = createStore();

      expect(() => store.addTrainCharacteristicsRef(0, { targetId: 'tc-1' })).toThrow(
        WorkspaceStoreNotFoundError,
      );
    });

    it('removes a TrainCharacteristicsRef by index', () => {
      const store = createStore();
      store.appendSegmentProfileReference('sp-1');
      store.addTrainCharacteristicsRef(0, { targetId: 'tc-1' });
      store.addTrainCharacteristicsRef(0, { targetId: 'tc-2' });

      store.removeTrainCharacteristicsRef(0, 0);

      expect(store.segmentProfileReferences()[0].trainCharacteristicsRefs).toEqual([
        { targetId: 'tc-2' },
      ]);
    });
  });

  describe('delete guards', () => {
    it('refuses to delete a SegmentProfile that is referenced in the route', () => {
      const store = createStore();
      store.addSegmentProfile({ id: 'sp-1' });
      store.appendSegmentProfileReference('sp-1');
      store.appendSegmentProfileReference('sp-1');

      let caught: unknown;
      try {
        store.deleteSegmentProfile('sp-1');
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(ReferenceInUseError);
      const error = caught as ReferenceInUseError;
      expect(error.kind).toBe('segmentProfile');
      expect(error.id).toBe('sp-1');
      expect(error.referenceCount).toBe(2);
      expect(store.segmentProfiles()).toEqual([{ id: 'sp-1' }]);
    });

    it('allows deleting a SegmentProfile once every reference to it is removed', () => {
      const store = createStore();
      store.addSegmentProfile({ id: 'sp-1' });
      store.appendSegmentProfileReference('sp-1');
      store.removeSegmentProfileReference(0);

      store.deleteSegmentProfile('sp-1');

      expect(store.segmentProfiles()).toEqual([]);
    });

    it('refuses to delete TrainCharacteristics that are referenced on an occurrence', () => {
      const store = createStore();
      store.addTrainCharacteristics({ id: 'tc-1' });
      store.appendSegmentProfileReference('sp-1');
      store.appendSegmentProfileReference('sp-1');
      store.addTrainCharacteristicsRef(0, { targetId: 'tc-1' });
      store.addTrainCharacteristicsRef(1, { targetId: 'tc-1' });

      let caught: unknown;
      try {
        store.deleteTrainCharacteristics('tc-1');
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(ReferenceInUseError);
      const error = caught as ReferenceInUseError;
      expect(error.kind).toBe('trainCharacteristics');
      expect(error.id).toBe('tc-1');
      expect(error.referenceCount).toBe(2);
      expect(store.trainCharacteristics()).toEqual([{ id: 'tc-1' }]);
    });

    it('allows deleting TrainCharacteristics once every TrainCharacteristicsRef is removed', () => {
      const store = createStore();
      store.addTrainCharacteristics({ id: 'tc-1' });
      store.appendSegmentProfileReference('sp-1');
      store.addTrainCharacteristicsRef(0, { targetId: 'tc-1' });
      store.removeTrainCharacteristicsRef(0, 0);

      store.deleteTrainCharacteristics('tc-1');

      expect(store.trainCharacteristics()).toEqual([]);
    });
  });

  describe('replaceJourney', () => {
    it('swaps in a new Journey wholesale', () => {
      const store = createStore();
      const imported: Journey = {
        journeyProfile: {
          segmentProfileReferences: [
            {
              targetId: 'sp-1',
              trainCharacteristicsRefs: [{ targetId: 'tc-1' }],
            },
          ],
        },
        segmentProfiles: [{ id: 'sp-1' }],
        trainCharacteristics: [{ id: 'tc-1' }],
      };

      store.replaceJourney(imported);

      expect(store.segmentProfiles()).toEqual([{ id: 'sp-1' }]);
      expect(store.trainCharacteristics()).toEqual([{ id: 'tc-1' }]);
      expect(store.segmentProfileReferences()).toEqual([
        { targetId: 'sp-1', trainCharacteristicsRefs: [{ targetId: 'tc-1' }] },
      ]);
    });

    it('clones so later mutations of the caller object do not affect the store', () => {
      const store = createStore();
      const imported: Journey = {
        journeyProfile: {
          segmentProfileReferences: [{ targetId: 'sp-1', trainCharacteristicsRefs: [] }],
        },
        segmentProfiles: [{ id: 'sp-1' }],
        trainCharacteristics: [],
      };

      store.replaceJourney(imported);
      imported.segmentProfiles.push({ id: 'sp-2' });
      imported.journeyProfile.segmentProfileReferences[0].targetId = 'mutated';

      expect(store.segmentProfiles()).toEqual([{ id: 'sp-1' }]);
      expect(store.segmentProfileReferences()[0].targetId).toBe('sp-1');
    });

    it('supports re-importing an empty Journey as a reset', () => {
      const store = createStore();
      store.addSegmentProfile({ id: 'sp-1' });
      store.appendSegmentProfileReference('sp-1');

      store.replaceJourney(createEmptyJourney());

      expect(store.segmentProfiles()).toEqual([]);
      expect(store.segmentProfileReferences()).toEqual([]);
    });
  });

  describe('readonly surface', () => {
    it('does not share mutable state across signal reads', () => {
      const store = createStore();
      store.addSegmentProfile({ id: 'sp-1' });
      store.appendSegmentProfileReference('sp-1');

      const firstSnapshot = store.segmentProfiles();
      store.addSegmentProfile({ id: 'sp-2' });
      const secondSnapshot = store.segmentProfiles();

      expect(firstSnapshot).not.toBe(secondSnapshot);
      expect(firstSnapshot.map((sp) => sp.id)).toEqual(['sp-1']);
      expect(secondSnapshot.map((sp) => sp.id)).toEqual(['sp-1', 'sp-2']);
    });

    it('returns a new SegmentProfileReference array after a route-level change', () => {
      const store = createStore();
      store.appendSegmentProfileReference('sp-1');
      const before = store.segmentProfileReferences();

      store.appendSegmentProfileReference('sp-2');
      const after = store.segmentProfileReferences();

      expect(before).not.toBe(after);
      expect(before).toHaveLength(1);
      expect(after).toHaveLength(2);
    });
  });
});
