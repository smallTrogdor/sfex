import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { CdkDrag, CdkDragHandle, CdkDropList, type CdkDragDrop } from '@angular/cdk/drag-drop';
import { CdkScrollable } from '@angular/cdk/scrolling';
import { FormsModule } from '@angular/forms';
import { SbbButton, SbbMiniButton } from '@sbb-esta/lyne-angular/button';
import { SbbIcon } from '@sbb-esta/lyne-angular/icon';
import { SbbMenu, SbbMenuButton, SbbMenuTrigger } from '@sbb-esta/lyne-angular/menu';
import { SbbNotification } from '@sbb-esta/lyne-angular/notification';
import { SbbChipLabel } from '@sbb-esta/lyne-angular/chip-label';
import type { TimelinePoint, TimelinePointId } from '../../domain';
import {
  FixtureStore,
  SegmentReferencesPointError,
  type NewTimelinePoint,
} from '../../data-access';
import { Panel } from '../../../shared/ui/panel';
import { TimelinePearlChain } from './ui/timeline-pearl-chain';

/** Seven point kinds the MVP timeline editor exposes. */
const EDITABLE_KINDS = [
  'servicePoint',
  'signal',
  'balise',
  'speedChange',
  'curvePoint',
  'protectionSection',
  'kilometreReference',
] as const;

type EditableKind = (typeof EDITABLE_KINDS)[number];

const KIND_LABELS: Record<EditableKind, string> = {
  servicePoint: 'Service point',
  signal: 'Signal',
  balise: 'Balise',
  speedChange: 'Speed change',
  curvePoint: 'Curve point',
  protectionSection: 'Protection section',
  kilometreReference: 'Kilometre reference',
};

const SHORT_KIND_LABELS: Record<TimelinePoint['kind'], string> = {
  servicePoint: 'SP',
  signal: 'Signal',
  balise: 'Balise',
  speedChange: 'Speed',
  curvePoint: 'Curve',
  protectionSection: 'Protect',
  kilometreReference: 'km ref',
};

/**
 * Lean timeline list. Clicking a row selects the point for the sidebar
 * inspector (owned by `PointInspector`); each row has a drag handle, a
 * type tag, kilometre, summary and an overflow menu. Add point and the row
 * overflow both use Lyne menus so the row chrome stays compact on 100+
 * point fixtures.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-timeline-editor',
  templateUrl: './timeline-editor.html',
  styleUrl: './timeline-editor.scss',
  imports: [
    FormsModule,
    Panel,
    TimelinePearlChain,
    SbbButton,
    SbbIcon,
    SbbMenu,
    SbbMenuButton,
    SbbMenuTrigger,
    SbbMiniButton,
    SbbNotification,
    SbbChipLabel,
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
    CdkScrollable,
  ],
})
export class TimelineEditor {
  readonly #store = inject(FixtureStore);
  readonly #error = signal<string | null>(null);
  readonly #host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly #injector = inject(Injector);
  protected readonly announcement = signal('');
  protected readonly keyboardDrag = signal<{
    id: TimelinePointId;
    originalIndex: number;
    targetIndex: number;
  } | null>(null);

  protected readonly rows = computed(() =>
    this.#store.orderedTimeline().map((entry) => ({
      ...entry,
      referenced: this.#store.pointIsReferenced(entry.point.id),
    })),
  );
  protected readonly imported = computed(() => !!this.#store.trainConfig().sourceDocument);
  protected readonly editableKinds = EDITABLE_KINDS;
  protected readonly kindLabels = KIND_LABELS;
  protected readonly error = this.#error.asReadonly();

  protected trackById(_index: number, entry: { readonly point: TimelinePoint }): string {
    return entry.point.id;
  }

  protected isSelected(id: TimelinePointId): boolean {
    return this.#store.selectedTimelinePointId() === id;
  }

  protected selectPoint(id: TimelinePointId): void {
    this.#store.selectTimelinePoint(id);
  }

  protected addKind(kind: EditableKind): void {
    const id = this.#store.addTimelinePoint(blankPointForKind(kind));
    this.#store.selectTimelinePoint(id);
  }

  protected deletePoint(id: TimelinePointId): void {
    try {
      this.#store.removeTimelinePoint(id);
      this.#error.set(null);
    } catch (error) {
      if (error instanceof SegmentReferencesPointError) {
        this.#error.set(
          `Cannot delete: point is referenced by ${error.segmentIndexes.length} segment(s).`,
        );
      } else {
        this.#error.set(error instanceof Error ? error.message : 'Could not delete point.');
      }
    }
  }

  protected summariseRow(point: TimelinePoint): string {
    switch (point.kind) {
      case 'servicePoint':
        return [point.abbreviation, point.name].filter(Boolean).join(' · ');
      case 'signal':
        return [point.systemDesignation, point.signalType].filter(Boolean).join(' · ');
      case 'balise':
        return [point.groupDesignation, point.number]
          .filter((value) => value !== undefined)
          .join(' · ');
      case 'speedChange':
        return (point.speeds ?? [])
          .map((speed) => `${speed.trainSeries ?? ''}:${speed.speed ?? ''}`)
          .join(', ');
      case 'curvePoint':
        return [point.curvePointType, point.curveType].filter(Boolean).join(' · ');
      case 'protectionSection':
        return [point.designation, point.lengthMeters]
          .filter((value) => value !== undefined)
          .join(' · ');
      case 'kilometreReference':
        return point.value === undefined ? '' : String(point.value);
    }
  }

  protected shortLabelForKind(kind: TimelinePoint['kind']): string {
    return SHORT_KIND_LABELS[kind];
  }

  protected dropPoint(event: CdkDragDrop<unknown, unknown, TimelinePointId>): void {
    this.commitReorder(event.item.data, event.previousIndex, event.currentIndex);
  }

  private commitReorder(id: TimelinePointId, previousIndex: number, currentIndex: number): void {
    try {
      if (previousIndex !== currentIndex) {
        this.#store.reorderTimelinePoint(id, currentIndex);
        this.#error.set(null);
      }
      this.announcement.set(`Point #${previousIndex + 1} dropped at position ${currentIndex + 1}.`);
    } catch (error) {
      this.#error.set(error instanceof Error ? error.message : 'Could not move point.');
      this.announcement.set(`Point #${previousIndex + 1} could not be moved.`);
    }
    afterNextRender(() => this.focusHandle(id), { injector: this.#injector });
  }

  private focusHandle(id: TimelinePointId): void {
    const handles = this.#host.nativeElement.querySelectorAll<HTMLButtonElement>(
      '.timeline-editor__drag-handle',
    );
    Array.from(handles)
      .find((handle) => handle.dataset['pointId'] === id)
      ?.focus();
  }

  protected cancelKeyboardDrag(): void {
    const drag = this.keyboardDrag();
    if (!drag) return;
    this.keyboardDrag.set(null);
    this.announcement.set(`Point #${drag.originalIndex + 1} reorder cancelled.`);
    afterNextRender(() => this.focusHandle(drag.id), { injector: this.#injector });
  }

  protected handleReorderKeydown(event: KeyboardEvent, id: TimelinePointId, index: number): void {
    const drag = this.keyboardDrag();
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (event.repeat) return;
      if (drag) {
        this.keyboardDrag.set(null);
        this.commitReorder(drag.id, drag.originalIndex, drag.targetIndex);
      } else {
        this.keyboardDrag.set({ id, originalIndex: index, targetIndex: index });
        this.announcement.set(`Point #${index + 1} grabbed.`);
      }
    } else if (drag && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      const targetIndex = Math.max(
        0,
        Math.min(this.rows().length - 1, drag.targetIndex + (event.key === 'ArrowUp' ? -1 : 1)),
      );
      this.keyboardDrag.set({ ...drag, targetIndex });
      this.announcement.set(
        `Point #${drag.originalIndex + 1}, target position ${targetIndex + 1}.`,
      );
    } else if (drag && event.key === 'Escape') {
      event.preventDefault();
      this.cancelKeyboardDrag();
    }
  }
}

function blankPointForKind(kind: EditableKind): NewTimelinePoint {
  switch (kind) {
    case 'servicePoint':
      return { kind: 'servicePoint', kilometre: [] };
    case 'signal':
      return { kind: 'signal', kilometre: [] };
    case 'balise':
      return { kind: 'balise', kilometre: [] };
    case 'speedChange':
      return { kind: 'speedChange', kilometre: [] };
    case 'curvePoint':
      return { kind: 'curvePoint', kilometre: [], curvePointType: 'begin' };
    case 'protectionSection':
      return { kind: 'protectionSection', kilometre: [] };
    case 'kilometreReference':
      return { kind: 'kilometreReference', kilometre: [] };
  }
}
