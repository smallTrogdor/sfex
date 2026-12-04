import { Injectable, computed, signal } from '@angular/core';
import {
  createEmptyJourney,
  type Journey,
  type JourneyProfile,
  type SegmentProfile,
  type SegmentProfileReference,
  type TrainCharacteristics,
  type TrainCharacteristicsRef,
} from '../domain';

/**
 * Thrown when a delete command targets a definition that is still referenced
 * from the route. The `kind` and `id` let callers surface a specific message
 * and the `referenceCount` is reported for context.
 */
export class ReferenceInUseError extends Error {
  readonly kind: 'segmentProfile' | 'trainCharacteristics';
  readonly id: string;
  readonly referenceCount: number;

  constructor(kind: 'segmentProfile' | 'trainCharacteristics', id: string, referenceCount: number) {
    const label = kind === 'segmentProfile' ? 'SegmentProfile' : 'TrainCharacteristics';
    super(`${label} "${id}" is still referenced ${referenceCount} time(s) in the route.`);
    this.name = 'ReferenceInUseError';
    this.kind = kind;
    this.id = id;
    this.referenceCount = referenceCount;
  }
}

/**
 * Thrown when a command targets a definition or reference that does not exist.
 * Keeps bugs in feature code visible instead of silently swallowing updates.
 */
export class WorkspaceStoreNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WorkspaceStoreNotFoundError';
  }
}

/**
 * Owns the one in-memory `Journey` for the workspace. Provided at the
 * workspace shell boundary so every workspace child view shares the same
 * instance, and is not `providedIn: 'root'` so a future multi-workspace
 * design cannot accidentally share state between instances.
 *
 * The writable signal is private; readonly signals and intention-revealing
 * commands are the only outside API. Internal updates always produce new
 * objects/arrays so values handed to callers are never mutated afterwards.
 */
@Injectable()
export class WorkspaceStore {
  readonly #journey = signal<Journey>(createEmptyJourney());
  readonly #journeyLoaded = signal(false);
  readonly #session = signal(0);
  readonly session = this.#session.asReadonly();
  readonly snapshot = this.#journey.asReadonly();

  readonly journeyProfile = computed<Readonly<JourneyProfile>>(
    () => this.#journey().journeyProfile,
  );

  /** True once a JourneyProfile exists in memory (created blank or imported). */
  readonly hasJourney = this.#journeyLoaded.asReadonly();

  readonly segmentProfiles = computed<readonly SegmentProfile[]>(
    () => this.#journey().segmentProfiles,
  );

  readonly trainCharacteristics = computed<readonly TrainCharacteristics[]>(
    () => this.#journey().trainCharacteristics,
  );

  readonly segmentProfileReferences = computed<readonly SegmentProfileReference[]>(
    () => this.#journey().journeyProfile.segmentProfileReferences,
  );

  // -- Segment Profile library ------------------------------------------------

  addSegmentProfile(segmentProfile: SegmentProfile): void {
    this.#journey.update((journey) => ({
      ...journey,
      segmentProfiles: [...journey.segmentProfiles, { ...segmentProfile }],
    }));
  }

  updateSegmentProfile(id: string, patch: Partial<SegmentProfile>): void {
    this.#journey.update((journey) => {
      const index = journey.segmentProfiles.findIndex((sp) => sp.id === id);
      if (index === -1) {
        throw new WorkspaceStoreNotFoundError(`SegmentProfile "${id}" does not exist.`);
      }
      const segmentProfiles = journey.segmentProfiles.slice();
      segmentProfiles[index] = { ...segmentProfiles[index], ...patch };
      return { ...journey, segmentProfiles };
    });
  }

  deleteSegmentProfile(id: string): void {
    const count = this.#countSegmentProfileReferences(id);
    if (count > 0) {
      throw new ReferenceInUseError('segmentProfile', id, count);
    }
    this.#journey.update((journey) => ({
      ...journey,
      segmentProfiles: journey.segmentProfiles.filter((sp) => sp.id !== id),
    }));
  }

  // -- Train Characteristics library -----------------------------------------

  addTrainCharacteristics(trainCharacteristics: TrainCharacteristics): void {
    this.#journey.update((journey) => ({
      ...journey,
      trainCharacteristics: [...journey.trainCharacteristics, { ...trainCharacteristics }],
    }));
  }

  updateTrainCharacteristics(id: string, patch: Partial<TrainCharacteristics>): void {
    this.#journey.update((journey) => {
      const index = journey.trainCharacteristics.findIndex((tc) => tc.id === id);
      if (index === -1) {
        throw new WorkspaceStoreNotFoundError(`TrainCharacteristics "${id}" does not exist.`);
      }
      const trainCharacteristics = journey.trainCharacteristics.slice();
      trainCharacteristics[index] = { ...trainCharacteristics[index], ...patch };
      return { ...journey, trainCharacteristics };
    });
  }

  deleteTrainCharacteristics(id: string): void {
    const count = this.#countTrainCharacteristicsReferences(id);
    if (count > 0) {
      throw new ReferenceInUseError('trainCharacteristics', id, count);
    }
    this.#journey.update((journey) => ({
      ...journey,
      trainCharacteristics: journey.trainCharacteristics.filter((tc) => tc.id !== id),
    }));
  }

  // -- Route (JourneyProfile.segmentProfileReferences) -----------------------

  appendSegmentProfileReference(segmentProfileId: string): void {
    this.#updateReferences((references) => [
      ...references,
      { targetId: segmentProfileId, trainCharacteristicsRefs: [] },
    ]);
  }

  changeSegmentProfileReferenceTarget(sprIndex: number, segmentProfileId: string): void {
    this.#updateReferenceAt(sprIndex, (reference) => ({
      ...reference,
      targetId: segmentProfileId,
    }));
  }

  /**
   * Patch non-identity fields on an existing reference (e.g. SP_Direction).
   * The `trainCharacteristicsRefs` list is preserved untouched.
   */
  updateSegmentProfileReference(
    sprIndex: number,
    patch: Partial<Omit<SegmentProfileReference, 'trainCharacteristicsRefs'>>,
  ): void {
    this.#updateReferenceAt(sprIndex, (reference) => ({ ...reference, ...patch }));
  }

  moveTrainCharacteristicsRef(sprIndex: number, refIndex: number, delta: number): void {
    this.#updateReferenceAt(sprIndex, (spr) => {
      this.#assertTrainCharacteristicsRefIndex(spr.trainCharacteristicsRefs, refIndex);
      const target = refIndex + delta;
      if (target < 0 || target >= spr.trainCharacteristicsRefs.length) {
        throw new WorkspaceStoreNotFoundError(
          `Cannot move TrainCharacteristicsRef at index ${refIndex} by ${delta}; destination is out of range.`,
        );
      }
      const next = spr.trainCharacteristicsRefs.slice();
      [next[refIndex], next[target]] = [next[target], next[refIndex]];
      return { ...spr, trainCharacteristicsRefs: next };
    });
  }

  moveSegmentProfileReference(sprIndex: number, delta: number): void {
    this.#updateReferences((references) => {
      this.#assertReferenceIndex(references, sprIndex);
      const target = sprIndex + delta;
      if (target < 0 || target >= references.length) {
        throw new WorkspaceStoreNotFoundError(
          `Cannot move reference at index ${sprIndex} by ${delta}; destination is out of range.`,
        );
      }
      const next = references.slice();
      [next[sprIndex], next[target]] = [next[target], next[sprIndex]];
      return next;
    });
  }

  removeSegmentProfileReference(sprIndex: number): void {
    this.#updateReferences((references) => {
      this.#assertReferenceIndex(references, sprIndex);
      return references.filter((_, i) => i !== sprIndex);
    });
  }

  // -- Train Characteristics refs on the route -------------------------------

  addTrainCharacteristicsRef(sprIndex: number, reference: TrainCharacteristicsRef): void {
    this.#updateReferenceAt(sprIndex, (spr) => ({
      ...spr,
      trainCharacteristicsRefs: [...spr.trainCharacteristicsRefs, { ...reference }],
    }));
  }

  updateTrainCharacteristicsRef(
    sprIndex: number,
    refIndex: number,
    patch: Partial<TrainCharacteristicsRef>,
  ): void {
    this.#updateReferenceAt(sprIndex, (spr) => {
      this.#assertTrainCharacteristicsRefIndex(spr.trainCharacteristicsRefs, refIndex);
      const trainCharacteristicsRefs = spr.trainCharacteristicsRefs.slice();
      trainCharacteristicsRefs[refIndex] = { ...trainCharacteristicsRefs[refIndex], ...patch };
      return { ...spr, trainCharacteristicsRefs };
    });
  }

  removeTrainCharacteristicsRef(sprIndex: number, refIndex: number): void {
    this.#updateReferenceAt(sprIndex, (spr) => {
      this.#assertTrainCharacteristicsRefIndex(spr.trainCharacteristicsRefs, refIndex);
      return {
        ...spr,
        trainCharacteristicsRefs: spr.trainCharacteristicsRefs.filter((_, i) => i !== refIndex),
      };
    });
  }

  // -- Import ----------------------------------------------------------------

  /**
   * Replaces the current journey wholesale. Used by the import path. Clones
   * deeply so the caller cannot mutate stored state through the reference it
   * passed in.
   */
  replaceJourney(journey: Journey, newJourney = true): void {
    if (newJourney) this.#session.update((value) => value + 1);
    this.#journey.set(structuredClone(journey));
    this.#journeyLoaded.set(true);
  }

  /**
   * Marks the workspace as holding a fresh, empty JourneyProfile. Features use
   * this to unlock their UI without going through import.
   */
  createBlankJourney(): void {
    this.#session.update((value) => value + 1);
    this.#journey.set(createEmptyJourney());
    this.#journeyLoaded.set(true);
  }

  // -- Internals -------------------------------------------------------------

  #countSegmentProfileReferences(segmentProfileId: string): number {
    return this.#journey().journeyProfile.segmentProfileReferences.filter(
      (spr) => spr.targetId === segmentProfileId,
    ).length;
  }

  #countTrainCharacteristicsReferences(trainCharacteristicsId: string): number {
    let count = 0;
    for (const spr of this.#journey().journeyProfile.segmentProfileReferences) {
      for (const ref of spr.trainCharacteristicsRefs) {
        if (ref.targetId === trainCharacteristicsId) count += 1;
      }
    }
    return count;
  }

  #updateReferences(
    transform: (references: SegmentProfileReference[]) => SegmentProfileReference[],
  ): void {
    this.#journey.update((journey) => ({
      ...journey,
      journeyProfile: {
        ...journey.journeyProfile,
        segmentProfileReferences: transform(journey.journeyProfile.segmentProfileReferences),
      },
    }));
  }

  #updateReferenceAt(
    sprIndex: number,
    transform: (reference: SegmentProfileReference) => SegmentProfileReference,
  ): void {
    this.#updateReferences((references) => {
      this.#assertReferenceIndex(references, sprIndex);
      const next = references.slice();
      next[sprIndex] = transform(next[sprIndex]);
      return next;
    });
  }

  #assertReferenceIndex(references: readonly SegmentProfileReference[], sprIndex: number): void {
    if (sprIndex < 0 || sprIndex >= references.length) {
      throw new WorkspaceStoreNotFoundError(
        `SegmentProfileReference at index ${sprIndex} does not exist.`,
      );
    }
  }

  #assertTrainCharacteristicsRefIndex(
    references: readonly TrainCharacteristicsRef[],
    refIndex: number,
  ): void {
    if (refIndex < 0 || refIndex >= references.length) {
      throw new WorkspaceStoreNotFoundError(
        `TrainCharacteristicsRef at index ${refIndex} does not exist.`,
      );
    }
  }
}
