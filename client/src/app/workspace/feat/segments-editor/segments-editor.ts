import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SbbButton, SbbMiniButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbMenu, SbbMenuButton, SbbMenuTrigger } from '@sbb-esta/lyne-angular/menu';
import { SbbNotification } from '@sbb-esta/lyne-angular/notification';
import type {
  AdditionalSpeedRestrictionSegment,
  BracketStationSegment,
  TimelinePoint,
  TimelinePointId,
} from '../../domain';
import { FixtureStore } from '../../data-access';
import { Panel } from '../../../shared/ui/panel';

interface AsrDraft {
  startPointId: TimelinePointId | '';
  endPointId: TimelinePointId | '';
  speed: number | null;
  reason: string;
}

interface BracketDraft {
  startPointId: TimelinePointId | '';
  endPointId: TimelinePointId | '';
}

/**
 * Speed restrictions and bracket stations rendered as summary rows. Saved
 * rows collapse to a single line "Start → End · speed · reason" with an
 * overflow menu (Edit, Delete). Edit opens the same inline form Add uses;
 * at most one form is open at a time. Add is disabled with help text when
 * fewer than two timeline points exist.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-segments-editor',
  templateUrl: './segments-editor.html',
  styleUrl: './segments-editor.scss',
  imports: [
    FormsModule,
    Panel,
    SbbButton,
    SbbFormField,
    SbbMenu,
    SbbMenuButton,
    SbbMenuTrigger,
    SbbMiniButton,
    SbbNotification,
    SbbSecondaryButton,
  ],
})
export class SegmentsEditor {
  readonly #store = inject(FixtureStore);
  readonly #error = signal<string | null>(null);
  readonly #asrDraft = signal<AsrDraft | null>(null);
  readonly #bracketDraft = signal<BracketDraft | null>(null);
  readonly #editingIndex = signal<number | null>(null);

  protected readonly error = this.#error.asReadonly();
  protected readonly asrDraft = this.#asrDraft.asReadonly();
  protected readonly bracketDraft = this.#bracketDraft.asReadonly();
  protected readonly editingIndex = this.#editingIndex.asReadonly();

  protected readonly pointOptions = computed(() =>
    this.#store.timeline().map((point, order) => ({
      id: point.id,
      label: this.#labelForPoint(point, order),
    })),
  );

  protected readonly asrs = computed(() =>
    this.#store
      .segments()
      .map((segment, index) => ({ segment, index }))
      .filter(
        (entry): entry is { segment: AdditionalSpeedRestrictionSegment; index: number } =>
          entry.segment.kind === 'additionalSpeedRestriction',
      ),
  );

  protected readonly brackets = computed(() =>
    this.#store
      .segments()
      .map((segment, index) => ({ segment, index }))
      .filter(
        (entry): entry is { segment: BracketStationSegment; index: number } =>
          entry.segment.kind === 'bracketStation',
      ),
  );

  /** Resolve a timeline point id to the short label used in summary rows. */
  protected labelForPoint(id: TimelinePointId): string {
    const index = this.#store.timeline().findIndex((point) => point.id === id);
    if (index === -1) return '(unknown)';
    return this.#labelForPoint(this.#store.timeline()[index], index);
  }

  // -- Row-level editing -----------------------------------------------------

  protected startEditing(index: number): void {
    // Only one form is visible at a time: close any open draft first.
    this.cancelAsrDraft();
    this.cancelBracketDraft();
    this.#editingIndex.set(index);
  }

  protected finishEditing(): void {
    this.#editingIndex.set(null);
  }

  // -- ASR commands ----------------------------------------------------------

  protected startAsrDraft(): void {
    if (this.pointOptions().length < 2) return;
    this.finishEditing();
    this.cancelBracketDraft();
    this.#asrDraft.set({ startPointId: '', endPointId: '', speed: null, reason: '' });
    this.#error.set(null);
  }

  protected updateAsrDraft<K extends keyof AsrDraft>(key: K, value: AsrDraft[K]): void {
    const draft = this.#asrDraft();
    if (!draft) return;
    this.#asrDraft.set({ ...draft, [key]: value });
  }

  protected cancelAsrDraft(): void {
    this.#asrDraft.set(null);
    this.#error.set(null);
  }

  protected saveAsrDraft(): void {
    const draft = this.#asrDraft();
    if (!draft) return;
    const endpoints = this.#validateEndpoints(draft.startPointId, draft.endPointId);
    if (!endpoints) return;
    const [startPointId, endPointId] = endpoints;
    const parsed = draft.speed ?? undefined;
    if (parsed !== undefined && !Number.isFinite(parsed)) {
      this.#error.set('Speed must be a number.');
      return;
    }
    const segment: AdditionalSpeedRestrictionSegment = {
      kind: 'additionalSpeedRestriction',
      startPointId,
      endPointId,
      speed: parsed,
      reason: draft.reason.trim() === '' ? undefined : draft.reason.trim(),
    };
    this.#store.addSegment(segment);
    this.#asrDraft.set(null);
    this.#error.set(null);
  }

  protected updateAsrEndpoint(
    index: number,
    key: 'startPointId' | 'endPointId',
    value: TimelinePointId,
  ): void {
    const target = this.#store.segments()[index] as AdditionalSpeedRestrictionSegment;
    const next = { ...target, [key]: value };
    const endpoints = this.#validateEndpoints(next.startPointId, next.endPointId);
    if (!endpoints) return;
    this.#store.updateSegment(index, { [key]: value });
    this.#error.set(null);
  }

  protected updateAsrSpeed(index: number, value: string): void {
    const trimmed = (value ?? '').toString().trim();
    if (trimmed === '') {
      this.#store.updateSegment(index, { speed: undefined });
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      this.#error.set('Speed must be a number.');
      return;
    }
    this.#error.set(null);
    this.#store.updateSegment(index, { speed: parsed });
  }

  protected updateAsrReason(index: number, value: string): void {
    this.#store.updateSegment(index, { reason: value === '' ? undefined : value });
  }

  // -- Bracket station commands ---------------------------------------------

  protected startBracketDraft(): void {
    if (this.pointOptions().length < 2) return;
    this.finishEditing();
    this.cancelAsrDraft();
    this.#bracketDraft.set({ startPointId: '', endPointId: '' });
    this.#error.set(null);
  }

  protected updateBracketDraft<K extends keyof BracketDraft>(key: K, value: BracketDraft[K]): void {
    const draft = this.#bracketDraft();
    if (!draft) return;
    this.#bracketDraft.set({ ...draft, [key]: value });
  }

  protected cancelBracketDraft(): void {
    this.#bracketDraft.set(null);
    this.#error.set(null);
  }

  protected saveBracketDraft(): void {
    const draft = this.#bracketDraft();
    if (!draft) return;
    const endpoints = this.#validateEndpoints(draft.startPointId, draft.endPointId);
    if (!endpoints) return;
    const [startPointId, endPointId] = endpoints;
    this.#store.addSegment({ kind: 'bracketStation', startPointId, endPointId });
    this.#bracketDraft.set(null);
    this.#error.set(null);
  }

  protected updateBracketEndpoint(
    index: number,
    key: 'startPointId' | 'endPointId',
    value: TimelinePointId,
  ): void {
    const target = this.#store.segments()[index] as BracketStationSegment;
    const next = { ...target, [key]: value };
    const endpoints = this.#validateEndpoints(next.startPointId, next.endPointId);
    if (!endpoints) return;
    this.#store.updateSegment(index, { [key]: value });
    this.#error.set(null);
  }

  protected removeSegment(index: number): void {
    this.#store.removeSegment(index);
    this.#editingIndex.set(null);
    this.#error.set(null);
  }

  // -- Internals -------------------------------------------------------------

  #labelForPoint(point: TimelinePoint, order: number): string {
    const kilometre = point.kilometre.join(',');
    const identity = describePoint(point);
    return `#${order + 1} ${identity}${kilometre === '' ? '' : ` · km ${kilometre}`}`;
  }

  #validateEndpoints(
    startPointId: TimelinePointId | '',
    endPointId: TimelinePointId | '',
  ): [TimelinePointId, TimelinePointId] | undefined {
    if (startPointId === '' || endPointId === '') {
      this.#error.set('Pick a start and an end point.');
      return undefined;
    }
    if (startPointId === endPointId) {
      this.#error.set('Start and end must be different timeline points.');
      return undefined;
    }
    const timeline = this.#store.timeline();
    const start = timeline.findIndex((point) => point.id === startPointId);
    const end = timeline.findIndex((point) => point.id === endPointId);
    if (start === -1 || end === -1) {
      this.#error.set('Endpoint points no longer exist on the timeline.');
      return undefined;
    }
    if (start >= end) {
      this.#error.set('End point must come after the start point on the timeline.');
      return undefined;
    }
    this.#error.set(null);
    return [startPointId, endPointId];
  }
}

function describePoint(point: TimelinePoint): string {
  switch (point.kind) {
    case 'servicePoint':
      return point.abbreviation ?? point.name ?? 'service point';
    case 'signal':
      return point.systemDesignation ?? 'signal';
    case 'balise':
      return point.groupDesignation ?? 'balise';
    case 'speedChange':
      return 'speed change';
    case 'curvePoint':
      return `curve ${point.curvePointType}`;
    case 'protectionSection':
      return point.designation ?? 'protection section';
    case 'kilometreReference':
      return 'km reference';
  }
}
