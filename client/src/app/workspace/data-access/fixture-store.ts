import { Injectable, computed, signal } from '@angular/core';
import { projectImportedFixture } from './imported-fixture-projection';
import {
  createEmptyFixture,
  reorderTimelineWithoutChangingOwnership,
  type FixtureJourney,
  type TimelinePoint,
  type TimelinePointId,
  type TimelineSegment,
  type TrainConfig,
  type BrakeSeriesDefinition,
} from '../domain';

/**
 * Thrown when a delete command targets a timeline point that is still
 * referenced by a segment. The feature uses `pointIsReferenced(id)` to
 * disable delete; this error keeps programmer bugs visible.
 */
export class SegmentReferencesPointError extends Error {
  readonly pointId: TimelinePointId;
  readonly segmentIndexes: readonly number[];

  constructor(pointId: TimelinePointId, segmentIndexes: readonly number[]) {
    super(
      `Timeline point "${pointId}" is still referenced by ${segmentIndexes.length} segment(s).`,
    );
    this.name = 'SegmentReferencesPointError';
    this.pointId = pointId;
    this.segmentIndexes = segmentIndexes;
  }
}

/**
 * Thrown when a command targets a timeline point or segment that does not
 * exist. Mirrors `WorkspaceStoreNotFoundError`.
 */
export class FixtureStoreNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FixtureStoreNotFoundError';
  }
}

/**
 * Distributive `Omit` so `TimelinePoint` keeps its discriminated-union shape
 * when callers add a point without pre-assigning the store-generated id.
 */
export type NewTimelinePoint = TimelinePoint extends infer T
  ? T extends TimelinePoint
    ? Omit<T, 'id'>
    : never
  : never;

/**
 * Patch shape for `updateTimelinePoint`. Excludes `id` (immutable) and
 * `kind` (changing a point's kind means removing and re-adding it), and
 * distributes over the union so unrelated fields do not collapse into a
 * single intersection type.
 */
export type TimelinePointPatch = TimelinePoint extends infer T
  ? T extends TimelinePoint
    ? Partial<Omit<T, 'id' | 'kind'>>
    : never
  : never;

/**
 * Patch shape for `updateSegment`. Keyed by segment index to stay stable
 * across timeline reorders (segment ids are pairs of timeline-point ids,
 * not segment-wide ids).
 */
export type TimelineSegmentPatch = TimelineSegment extends infer T
  ? T extends TimelineSegment
    ? Partial<Omit<T, 'kind'>>
    : never
  : never;

/**
 * Owns the one in-memory `FixtureJourney`. Provided at the fixture page
 * boundary (ticket 080), not `providedIn: 'root'`, so a future
 * multi-workspace design cannot accidentally share state.
 *
 * Writable signals are private. Readonly signals and intention-revealing
 * commands are the only outside API. Commands always produce new
 * objects/arrays so values handed to callers are never mutated afterwards.
 */
@Injectable()
export class FixtureStore {
  readonly #fixture = signal<FixtureJourney>(createEmptyFixture());
  readonly #selectedId = signal<TimelinePointId | null>(null);
  readonly #session = signal(0);
  readonly session = this.#session.asReadonly();
  readonly snapshot = this.#fixture.asReadonly();
  #idCounter = 0;

  readonly trainConfig = computed<Readonly<TrainConfig>>(() => this.#fixture().trainConfig);
  readonly timeline = computed<readonly TimelinePoint[]>(() => this.#fixture().timeline);
  readonly segments = computed<readonly TimelineSegment[]>(() => this.#fixture().segments);
  readonly selectedTimelinePointId = this.#selectedId.asReadonly();

  /** Currently selected timeline point, if any. Convenience derived signal. */
  readonly selectedTimelinePoint = computed<TimelinePoint | null>(() => {
    const id = this.#selectedId();
    if (id === null) return null;
    return this.timelineById().get(id) ?? null;
  });

  /** Map from point id to point, computed once per fixture change. */
  readonly timelineById = computed<ReadonlyMap<TimelinePointId, TimelinePoint>>(() => {
    const map = new Map<TimelinePointId, TimelinePoint>();
    for (const point of this.#fixture().timeline) map.set(point.id, point);
    return map;
  });

  /**
   * Timeline in list order, each entry tagged with its zero-based position.
   * Convenience for UI code that needs to display an order column without
   * re-deriving it from the array index.
   */
  readonly orderedTimeline = computed<
    readonly { readonly order: number; readonly point: TimelinePoint }[]
  >(() => this.#fixture().timeline.map((point, order) => ({ order, point })));

  // -- Train configuration ---------------------------------------------------

  updateTrainConfig(patch: Partial<TrainConfig>): void {
    this.#fixture.update((fixture) => ({
      ...fixture,
      trainConfig: { ...fixture.trainConfig, ...patch },
    }));
  }

  addAvailableBrakeSeries(definition: BrakeSeriesDefinition): void {
    this.#fixture.update((fixture) => ({
      ...fixture,
      trainConfig: {
        ...fixture.trainConfig,
        availableBrakeSeries: [...fixture.trainConfig.availableBrakeSeries, { ...definition }],
      },
    }));
  }

  removeAvailableBrakeSeries(index: number): void {
    this.#fixture.update((fixture) => {
      this.#assertBrakeSeriesIndex(fixture.trainConfig.availableBrakeSeries, index);
      return {
        ...fixture,
        trainConfig: {
          ...fixture.trainConfig,
          availableBrakeSeries: fixture.trainConfig.availableBrakeSeries.filter(
            (_, i) => i !== index,
          ),
        },
      };
    });
  }

  // -- Timeline --------------------------------------------------------------

  /**
   * Append a point to the timeline. The id is generated inside the store so
   * segments can reference points stably across reorders.
   */
  addTimelinePoint(point: NewTimelinePoint): TimelinePointId {
    this.#requireAuthoredStructure();
    const id = this.#nextId();
    this.#fixture.update((fixture) => ({
      ...fixture,
      timeline: [
        ...fixture.timeline,
        this.#clonePoint(
          {
            ...point,
            owningServicePointId:
              point.kind === 'servicePoint'
                ? id
                : [...fixture.timeline].reverse().find((entry) => entry.kind === 'servicePoint')
                    ?.id,
          },
          id,
        ),
      ],
    }));
    return id;
  }

  updateTimelinePoint(id: TimelinePointId, patch: TimelinePointPatch): void {
    this.#fixture.update((fixture) => {
      const index = fixture.timeline.findIndex((point) => point.id === id);
      if (index === -1) {
        throw new FixtureStoreNotFoundError(`Timeline point "${id}" does not exist.`);
      }
      const timeline = fixture.timeline.slice();
      // Casting here keeps the discriminated union on the stored value without
      // forcing callers through per-kind overloads for a simple field patch.
      timeline[index] = { ...timeline[index], ...patch } as TimelinePoint;
      const next = { ...fixture, timeline };
      if (next.trainConfig.sourceDocument) projectImportedFixture(next);
      return next;
    });
  }

  removeTimelinePoint(id: TimelinePointId): void {
    this.#requireAuthoredStructure();
    if (this.#hasOwnedContent(id)) {
      throw new Error(
        'Cannot delete a service point with dependent content. Move or delete its content explicitly first.',
      );
    }
    const referencingSegments = this.#segmentsReferencing(id);
    if (referencingSegments.length > 0) {
      throw new SegmentReferencesPointError(id, referencingSegments);
    }
    this.#fixture.update((fixture) => {
      const index = fixture.timeline.findIndex((point) => point.id === id);
      if (index === -1) {
        throw new FixtureStoreNotFoundError(`Timeline point "${id}" does not exist.`);
      }
      return { ...fixture, timeline: fixture.timeline.filter((point) => point.id !== id) };
    });
    if (this.#selectedId() === id) this.#selectedId.set(null);
  }

  moveTimelinePoint(id: TimelinePointId, delta: number): void {
    this.#fixture.update((fixture) => {
      const from = fixture.timeline.findIndex((point) => point.id === id);
      if (from === -1) {
        throw new FixtureStoreNotFoundError(`Timeline point "${id}" does not exist.`);
      }
      const to = from + delta;
      if (to < 0 || to >= fixture.timeline.length) {
        throw new FixtureStoreNotFoundError(
          `Cannot move timeline point "${id}" by ${delta}; destination is out of range.`,
        );
      }
      return { ...fixture, timeline: reorderArray(fixture.timeline, from, to) };
    });
  }

  reorderTimelinePoint(id: TimelinePointId, newIndex: number): void {
    this.#fixture.update((fixture) => {
      const from = fixture.timeline.findIndex((point) => point.id === id);
      if (from === -1) {
        throw new FixtureStoreNotFoundError(`Timeline point "${id}" does not exist.`);
      }
      if (newIndex < 0 || newIndex >= fixture.timeline.length) {
        throw new FixtureStoreNotFoundError(
          `Cannot reorder timeline point "${id}" to index ${newIndex}; destination is out of range.`,
        );
      }
      return { ...fixture, timeline: reorderArray(fixture.timeline, from, newIndex) };
    });
  }

  // -- Segments --------------------------------------------------------------

  addSegment(segment: TimelineSegment): void {
    this.#fixture.update((fixture) => {
      this.#assertPointExists(fixture.timeline, segment.startPointId);
      this.#assertPointExists(fixture.timeline, segment.endPointId);
      const next = { ...fixture, segments: [...fixture.segments, structuredClone(segment)] };
      if (next.trainConfig.sourceDocument) projectImportedFixture(next);
      return next;
    });
  }

  updateSegment(index: number, patch: TimelineSegmentPatch): void {
    this.#fixture.update((fixture) => {
      this.#assertSegmentIndex(fixture.segments, index);
      const segments = fixture.segments.slice();
      const next = { ...segments[index], ...patch } as TimelineSegment;
      this.#assertPointExists(fixture.timeline, next.startPointId);
      this.#assertPointExists(fixture.timeline, next.endPointId);
      segments[index] = next;
      const updated = { ...fixture, segments };
      if (updated.trainConfig.sourceDocument) projectImportedFixture(updated);
      return updated;
    });
  }

  removeSegment(index: number): void {
    this.#fixture.update((fixture) => {
      this.#assertSegmentIndex(fixture.segments, index);
      const next = { ...fixture, segments: fixture.segments.filter((_, i) => i !== index) };
      if (next.trainConfig.sourceDocument) projectImportedFixture(next);
      return next;
    });
  }

  // -- Selectors -------------------------------------------------------------

  /** True when any segment references the given point as start or end. */
  pointIsReferenced(id: TimelinePointId): boolean {
    return (
      !!this.#fixture().trainConfig.sourceDocument ||
      this.#segmentsReferencing(id).length > 0 ||
      this.#hasOwnedContent(id)
    );
  }

  /**
   * Select a timeline point for the inspector sidebar. `null` clears the
   * selection. The store owns this because both the timeline-editor feature
   * (list) and its inspector read from the same selection.
   */
  selectTimelinePoint(id: TimelinePointId | null): void {
    if (id === null) {
      this.#selectedId.set(null);
      return;
    }
    const exists = this.#fixture().timeline.some((point) => point.id === id);
    this.#selectedId.set(exists ? id : null);
  }

  // -- Import ----------------------------------------------------------------

  /**
   * Replace the current fixture wholesale. Used by the import path. Clones
   * deeply so the caller cannot mutate stored state through the reference
   * passed in, and resets the id counter beyond the highest numeric suffix
   * found in the incoming timeline so newly added points never collide.
   */
  replaceFixture(fixture: FixtureJourney, newJourney = true): void {
    if (newJourney) this.#session.update((value) => value + 1);
    this.#fixture.set(structuredClone(fixture));
    this.#idCounter = this.#maxIdSuffix(fixture.timeline);
    this.#selectedId.set(null);
  }

  // -- Internals -------------------------------------------------------------

  #hasOwnedContent(id: TimelinePointId): boolean {
    const timeline = this.#fixture().timeline;
    if (timeline.find((point) => point.id === id)?.kind !== 'servicePoint') return false;
    let owner: TimelinePointId | undefined;
    return timeline.some((point) => {
      if (point.kind === 'servicePoint') owner = point.id;
      return point.id !== id && (point.owningServicePointId ?? owner) === id;
    });
  }

  #requireAuthoredStructure(): void {
    if (this.#fixture().trainConfig.sourceDocument) {
      throw new Error(
        'Add or delete imported points and ranges in Full SFERA mode to retain their source references.',
      );
    }
  }

  #nextId(): TimelinePointId {
    this.#idCounter += 1;
    return `tp-${this.#idCounter}` as TimelinePointId;
  }

  #clonePoint(point: NewTimelinePoint, id: TimelinePointId): TimelinePoint {
    // Clone collection-valued fields so an outside mutation to the caller's
    // object does not propagate into stored state.
    const base = structuredClone(point) as Omit<TimelinePoint, 'id'>;
    return { ...base, id } as TimelinePoint;
  }

  #segmentsReferencing(id: TimelinePointId): number[] {
    const indexes: number[] = [];
    const segments = this.#fixture().segments;
    segments.forEach((segment, index) => {
      if (segment.startPointId === id || segment.endPointId === id) indexes.push(index);
    });
    return indexes;
  }

  #maxIdSuffix(timeline: readonly TimelinePoint[]): number {
    let max = 0;
    for (const point of timeline) {
      const match = /^tp-(\d+)$/.exec(point.id);
      if (match) {
        const value = Number.parseInt(match[1], 10);
        if (value > max) max = value;
      }
    }
    return max;
  }

  #assertPointExists(timeline: readonly TimelinePoint[], id: TimelinePointId): void {
    if (!timeline.some((point) => point.id === id)) {
      throw new FixtureStoreNotFoundError(`Timeline point "${id}" does not exist.`);
    }
  }

  #assertSegmentIndex(segments: readonly TimelineSegment[], index: number): void {
    if (index < 0 || index >= segments.length) {
      throw new FixtureStoreNotFoundError(`Segment at index ${index} does not exist.`);
    }
  }

  #assertBrakeSeriesIndex(series: readonly BrakeSeriesDefinition[], index: number): void {
    if (index < 0 || index >= series.length) {
      throw new FixtureStoreNotFoundError(
        `Available brake series at index ${index} does not exist.`,
      );
    }
  }
}

const reorderArray = reorderTimelineWithoutChangingOwnership;
