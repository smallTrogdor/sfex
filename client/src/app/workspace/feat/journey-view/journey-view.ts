import { CdkDrag, CdkDragPlaceholder, CdkDropList, type CdkDragDrop } from '@angular/cdk/drag-drop';
import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { SbbAutocomplete } from '@sbb-esta/lyne-angular/autocomplete';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import {
  SbbDialog,
  SbbDialogActions,
  SbbDialogClose,
  SbbDialogContent,
  SbbDialogTitle,
} from '@sbb-esta/lyne-angular/dialog';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbIcon } from '@sbb-esta/lyne-angular/icon';
import { SbbOption, SbbOptionHint } from '@sbb-esta/lyne-angular/option';
import {
  SbbSidebar,
  SbbSidebarCloseButton,
  SbbSidebarContainer,
  SbbSidebarContent,
  SbbSidebarTitle,
} from '@sbb-esta/lyne-angular/sidebar';
import { WorkspaceStore, type DeletePreview } from '../../data-access';
import {
  matchesSearch,
  timingPointIdOccurrences,
  type JourneyPoint,
  type JourneyPointDraft,
  type JourneyPointKind,
  type LocationCode,
  type LocationCodeRefusal,
  type MoveRefusal,
  type SegmentBoundary,
  type TimingPointIdRefusal,
} from '../../domain';
import { injectMessages, type Messages } from '../../util';
import { layOutSegmentView, type ListEntry } from './segment-view-layout';
import { JourneyCard, journeyPointLabel } from './ui/journey-card';
import { JourneyPointTypePicker } from './ui/journey-point-type-picker';
import { NewJourneyPointForm } from './ui/new-journey-point-form';
import { ServicePointForm } from './ui/service-point-form';
import { SignalForm } from './ui/signal-form';

const MAX_MATCHES = 12;
/**
 * How long a card must be pressed before it drags, in milliseconds. A mouse drags at once. A
 * finger holds the card first, so that a swipe still scrolls the list.
 */
const DRAG_START_DELAY = { mouse: 0, touch: 400 } as const;

/** The user picks a type, fills in the form, then places the ghost card in the list. */
type AddStep =
  | { readonly step: 'pickType' }
  | { readonly step: 'fill' | 'place'; readonly kind: JourneyPointKind };

/** The JourneyPoint the confirmation dialog asks about. */
interface PendingDelete {
  readonly point: JourneyPoint;
  readonly preview: DeletePreview;
}

/** A location code the store refused, with the reason. */
interface RefusedLocationCode {
  readonly code: LocationCode;
  readonly refusal: LocationCodeRefusal;
}

/** The result of the dialog button that confirms a delete. */
const CONFIRM_DELETE = 'delete';

/**
 * The Journey view: a card per JourneyPoint in journey order, a search that jumps to a card, and a
 * sidebar that edits the selected card or adds a JourneyPoint. Every change applies to the XML at
 * once. The Segment view is a layer on it that shows where each SegmentProfile begins and ends.
 */
@Component({
  imports: [
    CdkDrag,
    CdkDragPlaceholder,
    CdkDropList,
    JourneyCard,
    JourneyPointTypePicker,
    NewJourneyPointForm,
    SbbAutocomplete,
    SbbButton,
    SbbDialog,
    SbbDialogActions,
    SbbDialogClose,
    SbbDialogContent,
    SbbDialogTitle,
    SbbFormField,
    SbbIcon,
    SbbOption,
    SbbOptionHint,
    SbbSecondaryButton,
    SbbSidebar,
    SbbSidebarCloseButton,
    SbbSidebarContainer,
    SbbSidebarContent,
    SbbSidebarTitle,
    ServicePointForm,
    SignalForm,
  ],
  selector: 'app-journey-view',
  styleUrl: './journey-view.scss',
  templateUrl: './journey-view.html',
})
export class JourneyView {
  protected readonly store = inject(WorkspaceStore);
  protected readonly m = injectMessages();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly ghostCard = viewChild<ElementRef<HTMLElement>>('ghostCard');
  private readonly deleteDialog = viewChild(SbbDialog);

  protected readonly journeyLoaded = this.store.journeyLoaded;
  protected readonly journeyPoints = this.store.journeyPoints;

  protected readonly query = signal('');
  protected readonly selectedKey = signal<string | undefined>(undefined);
  /** The card the last search jumped to. */
  protected readonly foundKey = signal<string | undefined>(undefined);
  /** Why the last location code of the selected Service Point was refused. */
  private readonly locationCodeRefusal = signal<RefusedLocationCode | undefined>(undefined);
  private readonly timingPointIdRefusal = signal<TimingPointIdRefusal | undefined>(undefined);
  /** Why the last drop into another SegmentProfile was refused. The card went back to its place. */
  private readonly moveRefusal = signal<MoveRefusal | undefined>(undefined);

  protected readonly adding = signal<AddStep | undefined>(undefined);
  protected readonly draft = signal<JourneyPointDraft | undefined>(undefined);
  /** Why the location code of the draft was refused when the user inserted it. */
  protected readonly addRefusal = signal<RefusedLocationCode | undefined>(undefined);
  /** The ghost card sits in gap n, above JourneyPoint n. */
  protected readonly gap = signal(0);
  /** The gap under the pointer while the user drags the ghost card. */
  protected readonly hoverGap = signal<number | undefined>(undefined);

  /** Whether the Segment view is on. It is off again after a reload. */
  protected readonly segmentView = signal(false);

  protected readonly pendingDelete = signal<PendingDelete | undefined>(undefined);
  /** The JourneyPoint the user deleted last. The polite live region announces it. */
  private readonly deleted = signal<JourneyPoint | undefined>(undefined);

  protected readonly selected = computed(() =>
    this.journeyPoints().find((point) => point.key === this.selectedKey()),
  );
  protected readonly selectedServicePoint = computed(() => {
    const point = this.selected();
    return point?.kind === 'servicePoint' ? point : undefined;
  });
  protected readonly selectedSignal = computed(() => {
    const point = this.selected();
    return point?.kind === 'signal' ? point : undefined;
  });
  protected readonly title = computed(() => {
    const add = this.adding();
    const m = this.m().journeyView;
    if (add) {
      return add.step === 'pickType' ? m.addJourneyPoint : m.newKind(add.kind);
    }
    const point = this.selected();
    return point ? m.editing(point.kind, this.label(point)) : '';
  });
  /** How often the TP_ID of the selected Service Point occurs in the Journey. */
  protected readonly timingPointIdCount = computed(() => {
    const servicePoint = this.selectedServicePoint();
    return servicePoint
      ? timingPointIdOccurrences(this.journeyPoints(), servicePoint.timingPointId)
      : 0;
  });

  protected readonly matches = computed(() =>
    this.journeyPoints()
      .filter((point) => matchesSearch(point, this.query()))
      .slice(0, MAX_MATCHES),
  );
  protected readonly servicePointCount = computed(
    () => this.journeyPoints().filter((point) => point.kind === 'servicePoint').length,
  );
  protected readonly signalCount = computed(
    () => this.journeyPoints().length - this.servicePointCount(),
  );

  /** PROTOTYPE: the first and the last JourneyPoint of each SegmentProfile, by key. */
  protected readonly segmentEdges = computed(() => {
    const points = this.journeyPoints();
    const starts = new Set<string>();
    const ends = new Set<string>();
    points.forEach((point, index) => {
      if (point.segmentIndex !== points[index - 1]?.segmentIndex) {
        starts.add(point.key);
      }
      if (point.segmentIndex !== points[index + 1]?.segmentIndex) {
        ends.add(point.key);
      }
    });
    return { starts, ends };
  });

  protected readonly listEntries = computed(() => {
    const entries: ListEntry[] = this.journeyPoints().map((point) => ({ key: point.key, point }));
    if (this.adding()?.step === 'place') {
      entries.splice(this.gap(), 0, { key: 'ghost' });
    }
    return entries;
  });
  /** The cards and the ghost card, and with the Segment view on the Segment boundaries too. */
  protected readonly listRows = computed(() =>
    layOutSegmentView(this.listEntries(), this.segmentView() ? this.store.segmentBoundaries() : []),
  );
  protected readonly preview = computed(() => this.store.previewAdd(this.hoverGap() ?? this.gap()));
  protected readonly draftLabel = computed(() => {
    const draft = this.draft();
    const m = this.m().journeyView;
    if (draft?.kind === 'signal') {
      return draft.signalName.trim() || m.noSignalName;
    }
    return draft
      ? `${draft.name.trim() || draft.abbreviation.trim() || m.unnamedServicePoint} · ${draft.countryCode} ${draft.primaryLocationCode}`
      : '';
  });

  protected readonly deleteQuestion = computed(() => {
    const pending = this.pendingDelete();
    return pending
      ? this.m().journeyView.deleteQuestion(pending.point.kind, this.label(pending.point))
      : '';
  });
  protected readonly keptLocationNote = computed(() => {
    const kept = this.pendingDelete()?.preview.keptLocation;
    return kept
      ? this.m().journeyView.keptLocation(
          `${kept.countryCode} ${kept.primaryLocationCode}`,
          kept.usedBy.timingPointId,
          kept.usedBy.segmentProfileId,
        )
      : undefined;
  });

  protected readonly locationCodeError = computed(() =>
    describeRefusal(this.locationCodeRefusal(), this.m().journeyView),
  );
  protected readonly addError = computed(() =>
    describeRefusal(this.addRefusal(), this.m().journeyView),
  );
  protected readonly timingPointIdError = computed(() => {
    const refusal = this.timingPointIdRefusal();
    return refusal && describeTimingPointIdRefusal(refusal, this.m().journeyView);
  });
  protected readonly moveError = computed(() => {
    const refusal = this.moveRefusal();
    return refusal && describeMoveRefusal(refusal, this.m().journeyView);
  });
  /** What the polite live region announces. */
  protected readonly announcement = computed(() => {
    const point = this.deleted();
    return point ? this.m().journeyView.deleted(point.kind, this.label(point)) : '';
  });

  protected readonly dragStartDelay = DRAG_START_DELAY;
  protected readonly confirmDelete = CONFIRM_DELETE;

  /** The whole label of a side line, for the tooltip of a label that does not fit. */
  protected boundaryTitle({ length, name, segmentProfileId }: SegmentBoundary): string {
    return [length && `${length} m`, name, segmentProfileId].filter(Boolean).join(' · ');
  }

  protected label(point: JourneyPoint): string {
    return journeyPointLabel(point, this.m().journeyView.noSignalName);
  }

  protected cardId(key: string): string {
    return `journey-card-${key}`;
  }

  protected select(key: string): void {
    if (this.adding()) {
      return;
    }
    if (key !== this.selectedKey()) {
      this.locationCodeRefusal.set(undefined);
      this.timingPointIdRefusal.set(undefined);
      this.foundKey.set(undefined);
    }
    this.selectedKey.set(key);
  }

  protected jumpTo(point: JourneyPoint): void {
    this.cancelAdd();
    this.select(point.key);
    this.foundKey.set(point.key);
    this.scrollTo(point.key);
  }

  /**
   * A JourneyPoint card carries its key. The ghost card carries nothing. A refused move keeps its
   * message until the next drop.
   */
  protected drop(event: CdkDragDrop<unknown, unknown, string | undefined>): void {
    this.hoverGap.set(undefined);
    if (event.item.data === undefined) {
      this.gap.set(event.currentIndex);
      this.focusGhost();
    } else if (event.previousIndex !== event.currentIndex) {
      this.moveRefusal.set(this.store.moveJourneyPoint(event.item.data, event.currentIndex));
    }
  }

  /** A refused code keeps its message until the code changes again. Other fields still apply. */
  protected setLocationCode(key: string, code: LocationCode): void {
    const refusal = this.store.setLocationCode(key, code);
    this.locationCodeRefusal.set(refusal && { code, refusal });
  }

  /** A changed TP_ID changes the key of the card, so the selection follows it. */
  protected setTimingPointId(key: string, timingPointId: string): void {
    const result = this.store.setTimingPointId(key, timingPointId);
    if (result?.ok) {
      this.selectedKey.set(result.key);
      if (this.foundKey() === key) {
        this.foundKey.set(result.key);
      }
    }
    this.timingPointIdRefusal.set(result?.ok === false ? result.refusal : undefined);
  }

  protected close(): void {
    this.selectedKey.set(undefined);
    this.foundKey.set(undefined);
    this.locationCodeRefusal.set(undefined);
    this.timingPointIdRefusal.set(undefined);
    this.cancelAdd();
  }

  protected openAdd(): void {
    this.selectedKey.set(undefined);
    this.foundKey.set(undefined);
    this.draft.set(undefined);
    this.addRefusal.set(undefined);
    this.adding.set({ step: 'pickType' });
  }

  protected cancelAdd(): void {
    this.adding.set(undefined);
    this.draft.set(undefined);
    this.addRefusal.set(undefined);
    this.hoverGap.set(undefined);
  }

  /** Puts the ghost card in the middle of the cards the user currently sees. */
  protected placeGhost(kind: JourneyPointKind): void {
    this.gap.set(this.middleVisibleGap());
    this.adding.set({ step: 'place', kind });
    this.focusGhost();
  }

  protected moveGhost(delta: number): void {
    this.gap.set(Math.min(this.journeyPoints().length, Math.max(0, this.gap() + delta)));
    this.focusGhost();
  }

  protected ghostKeydown(event: KeyboardEvent): void {
    const actions: Record<string, () => void> = {
      ArrowUp: () => this.moveGhost(-1),
      ArrowDown: () => this.moveGhost(1),
      Enter: () => this.insert(),
      Escape: () => this.cancelAdd(),
    };
    if (event.target === event.currentTarget && actions[event.key]) {
      event.preventDefault();
      actions[event.key]();
    }
  }

  /** Adds the draft at the ghost card and opens the new JourneyPoint in the edit sidebar. */
  protected insert(): void {
    const draft = this.draft();
    if (!draft) {
      return;
    }
    const result = this.store.addJourneyPoint(draft, this.gap());
    if (result.ok) {
      this.cancelAdd();
      this.selectedKey.set(result.key);
      this.scrollTo(result.key);
    } else if (draft.kind === 'servicePoint' && result.refusal.reason !== 'noPlace') {
      this.addRefusal.set({ code: draft, refusal: result.refusal });
    }
  }

  /** Asks before deleting. Not available while a ghost card is being placed. */
  protected requestDelete(key: string): void {
    const point = this.journeyPoints().find((candidate) => candidate.key === key);
    const preview = this.store.previewDelete(key);
    if (this.adding() || !point || !preview) {
      return;
    }
    this.pendingDelete.set({ point, preview });
    this.deleteDialog()?.open();
  }

  /**
   * Runs once the dialog has closed and restored focus. A confirmed delete then closes the
   * sidebar and moves focus to the next card, or the previous one when the deleted card was last.
   */
  protected deleteDialogClosed(result: unknown): void {
    const pending = this.pendingDelete();
    this.pendingDelete.set(undefined);
    if (!pending || result !== CONFIRM_DELETE) {
      return;
    }
    const index = this.journeyPoints().findIndex((point) => point.key === pending.point.key);
    this.store.deleteJourneyPoint(pending.point.key);
    this.close();
    const points = this.journeyPoints();
    const next = points[Math.min(index, points.length - 1)];
    this.deleted.set(pending.point);
    if (next) {
      this.focusCard(next.key);
    }
  }

  private focusCard(key: string): void {
    setTimeout(() =>
      this.host.nativeElement
        .querySelector<HTMLElement>(`[id="${this.cardId(key)}"] button`)
        ?.focus(),
    );
  }

  private middleVisibleGap(): number {
    const host = this.host.nativeElement;
    const frame = host.querySelector('.frame')?.getBoundingClientRect();
    const top = Math.max(frame?.top ?? 0, 0);
    const bottom = Math.min(frame?.bottom ?? window.innerHeight, window.innerHeight);
    const visible = this.journeyPoints().flatMap((point, index) => {
      const rect = host.querySelector(`[id="${this.cardId(point.key)}"]`)?.getBoundingClientRect();
      return rect && rect.bottom > top && rect.top < bottom ? [index] : [];
    });
    return visible[Math.floor(visible.length / 2)] ?? 0;
  }

  private scrollTo(key: string): void {
    // Wait for the sidebar to open, which narrows the list, before scrolling.
    setTimeout(() =>
      this.host.nativeElement
        .querySelector(`[id="${this.cardId(key)}"]`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
    );
  }

  private focusGhost(): void {
    setTimeout(() => {
      const ghost = this.ghostCard()?.nativeElement;
      ghost?.focus();
      ghost?.scrollIntoView({ block: 'nearest' });
    });
  }
}

function describeMoveRefusal(
  { reason, segmentProfileId, value }: MoveRefusal,
  m: Messages['journeyView'],
): string {
  switch (reason) {
    case 'timingPointIdInUse':
      return m.notMovedTimingPointId(segmentProfileId, value);
    case 'locationCodeInUse':
      return m.notMovedLocationCode(segmentProfileId, value);
    case 'signalIdInUse':
      return m.notMovedSignalId(segmentProfileId, value);
  }
}

function describeTimingPointIdRefusal(
  refusal: TimingPointIdRefusal,
  m: Messages['journeyView'],
): string {
  switch (refusal.reason) {
    case 'timingPointIdBlank':
      return m.timingPointIdBlank;
    case 'timingPointIdInUse':
      return m.timingPointIdInUse(refusal.segmentProfileId);
  }
}

function describeRefusal(
  refused: RefusedLocationCode | undefined,
  m: Messages['journeyView'],
): string | undefined {
  switch (refused?.refusal.reason) {
    case undefined:
      return undefined;
    case 'locationCodeIncomplete':
      return m.locationCodeIncomplete;
    case 'locationCodeInUse':
      return m.locationCodeInUse(
        `${refused.code.countryCode.trim()} ${refused.code.primaryLocationCode.trim()}`,
        refused.refusal.usedBy,
      );
  }
}
