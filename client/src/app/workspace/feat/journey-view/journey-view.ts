import {
  CdkDrag,
  CdkDragPlaceholder,
  CdkDropList,
  type CdkDragDrop,
  type CdkDragSortEvent,
} from '@angular/cdk/drag-drop';
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { SbbAutocomplete } from '@sbb-esta/lyne-angular/autocomplete';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbCheckbox } from '@sbb-esta/lyne-angular/checkbox';
import {
  SbbDialog,
  SbbDialogActions,
  SbbDialogClose,
  SbbDialogContent,
  SbbDialogTitle,
} from '@sbb-esta/lyne-angular/dialog';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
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
  JOURNEY_POINT_KIND_LABELS,
  matchesSearch,
  sharingLocationCode,
  type JourneyPoint,
  type JourneyPointDraft,
  type JourneyPointKind,
  type JourneySegmentProfileReference,
  type LocationCode,
  type LocationCodeRefusal,
} from '../../domain';
import { JourneyCard, journeyPointLabel } from './ui/journey-card';
import { JourneyPointTypePicker } from './ui/journey-point-type-picker';
import { NewJourneyPointForm } from './ui/new-journey-point-form';
import { SegmentBoundary } from './ui/segment-boundary';
import { SegmentProfileForm } from './ui/segment-profile-form';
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

/** A keyboard preview of dragging a Segment boundary: negative moves it up past that many cards. */
interface BoundaryPreview {
  readonly segmentIndex: number;
  readonly cards: number;
}

/** The two SegmentProfiles a Segment boundary separates, and how many cards each has. */
interface BoundaryRange {
  readonly above: JourneySegmentProfileReference;
  readonly below: JourneySegmentProfileReference;
  readonly aboveCards: number;
  readonly belowCards: number;
}

/** The SegmentProfile the remove dialog asks about, and where its JourneyPoints go. */
interface PendingRemove {
  readonly segmentProfile: JourneySegmentProfileReference;
  readonly cards: number;
  readonly targetId: string;
}

/** The result of the dialog button that confirms a delete. */
const CONFIRM_DELETE = 'delete';
/** The result of the dialog button that confirms a remove. */
const CONFIRM_REMOVE = 'remove';

/** A card of the list, or the ghost card of a JourneyPoint being placed when `point` is missing. */
interface ListEntry {
  readonly key: string;
  readonly point?: JourneyPoint;
  /** The Segment boundary of a SegmentProfileReference, in the Segment view. */
  readonly segmentProfile?: JourneySegmentProfileReference;
  /** The Insert SegmentProfile action above SegmentProfileReference n, in the Segment view. */
  readonly insertAt?: number;
}

/**
 * The Journey view: a card per JourneyPoint in journey order, a search that jumps to a card, and a
 * sidebar that edits the selected card or adds a JourneyPoint. Every change applies to the XML at
 * once.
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
    SbbCheckbox,
    SbbDialog,
    SbbDialogActions,
    SbbDialogClose,
    SbbDialogContent,
    SbbDialogTitle,
    SbbFormField,
    SbbOption,
    SbbOptionHint,
    SbbSecondaryButton,
    SbbSidebar,
    SbbSidebarCloseButton,
    SbbSidebarContainer,
    SbbSidebarContent,
    SbbSidebarTitle,
    SegmentBoundary,
    SegmentProfileForm,
    ServicePointForm,
    SignalForm,
  ],
  selector: 'app-journey-view',
  styleUrl: './journey-view.scss',
  templateUrl: './journey-view.html',
})
export class JourneyView {
  protected readonly store = inject(WorkspaceStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly ghostCard = viewChild<ElementRef<HTMLElement>>('ghostCard');
  private readonly deleteDialog = viewChild('deleteDialog', { read: SbbDialog });
  private readonly removeDialog = viewChild('removeDialog', { read: SbbDialog });

  protected readonly journeyLoaded = this.store.journeyLoaded;
  protected readonly journeyPoints = this.store.journeyPoints;

  /** The Segment view layer is off until the user switches it on, and then stays as set. */
  protected readonly segmentView = signal(false);

  protected readonly query = signal('');
  protected readonly selectedKey = signal<string | undefined>(undefined);
  /** The card the last search or add jumped to. */
  protected readonly foundKey = signal<string | undefined>(undefined);
  protected readonly locationCodeError = signal<string | undefined>(undefined);

  protected readonly adding = signal<AddStep | undefined>(undefined);
  protected readonly draft = signal<JourneyPointDraft | undefined>(undefined);
  protected readonly addError = signal<string | undefined>(undefined);
  /** The ghost card sits in gap n, above JourneyPoint n. */
  protected readonly gap = signal(0);
  /** The gap under the pointer while the user drags the ghost card. */
  protected readonly hoverGap = signal<number | undefined>(undefined);

  protected readonly boundaryPreview = signal<BoundaryPreview | undefined>(undefined);

  /** The sidebar form inserts a SegmentProfile above SegmentProfileReference n. */
  protected readonly insertingAt = signal<number | undefined>(undefined);
  protected readonly pendingRemove = signal<PendingRemove | undefined>(undefined);

  protected readonly pendingDelete = signal<PendingDelete | undefined>(undefined);
  /** What the polite live region last announced. */
  protected readonly announcement = signal('');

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
    if (add) {
      return add.step === 'pickType'
        ? 'Add a JourneyPoint'
        : `New ${JOURNEY_POINT_KIND_LABELS[add.kind]}`;
    }
    if (this.insertingAt() !== undefined) {
      return 'Insert SegmentProfile';
    }
    const point = this.selected();
    return point ? `${JOURNEY_POINT_KIND_LABELS[point.kind]}: ${journeyPointLabel(point)}` : '';
  });
  protected readonly sharedWith = computed(() => {
    const servicePoint = this.selectedServicePoint();
    return servicePoint
      ? sharingLocationCode(this.journeyPoints(), servicePoint).map(
          (other) => `${journeyPointLabel(other)} at ${other.location} m`,
        )
      : [];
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

  /** The SegmentProfile each card shows under while a Segment boundary preview is showing. */
  private readonly previewSegmentIndexes = computed(() => {
    const preview = this.boundaryPreview();
    const range = preview && this.boundaryRange(preview.segmentIndex);
    const shown = new Map<string, number>();
    if (!preview || !range) {
      return shown;
    }
    const cards = clampCards(preview.cards, range);
    const points = this.journeyPoints();
    if (cards < 0) {
      points
        .filter((point) => point.segmentIndex === range.above.segmentIndex)
        .slice(range.aboveCards + cards)
        .forEach((point) => shown.set(point.key, range.below.segmentIndex));
    } else {
      points
        .filter((point) => point.segmentIndex === range.below.segmentIndex)
        .slice(0, cards)
        .forEach((point) => shown.set(point.key, range.above.segmentIndex));
    }
    return shown;
  });

  protected readonly listEntries = computed(() => {
    const points = this.journeyPoints();
    const cards: ListEntry[] = points.map((point) => ({ key: point.key, point }));
    const ghost = this.adding()?.step === 'place';
    if (ghost) {
      cards.splice(this.gap(), 0, { key: 'ghost' });
    }
    if (!this.segmentView()) {
      return cards;
    }
    // The ghost card joins the SegmentProfile of the JourneyPoint above it, or of the first one.
    const ghostSegmentIndex = points[Math.max(this.gap() - 1, 0)]?.segmentIndex;
    const shown = this.previewSegmentIndexes();
    const segmentIndexOf = (entry: ListEntry): number | undefined =>
      entry.point ? (shown.get(entry.key) ?? entry.point.segmentIndex) : ghostSegmentIndex;
    const segmentProfiles = this.store.segmentProfiles();
    const inserts = (insertAt: number): ListEntry => ({ key: `insert:${insertAt}`, insertAt });
    return [
      ...segmentProfiles.flatMap((segmentProfile): ListEntry[] => [
        inserts(segmentProfile.segmentIndex),
        { key: `segment:${segmentProfile.segmentIndex}`, segmentProfile },
        ...cards.filter((entry) => segmentIndexOf(entry) === segmentProfile.segmentIndex),
      ]),
      ...(segmentProfiles.length > 0 ? [inserts(segmentProfiles.length)] : []),
    ];
  });
  /** The entries the drop list sorts: everything but the Insert SegmentProfile actions. */
  private readonly dragEntries = computed(() =>
    this.listEntries().filter((entry) => entry.insertAt === undefined),
  );
  protected readonly preview = computed(() => this.store.previewAdd(this.hoverGap() ?? this.gap()));
  protected readonly draftLabel = computed(() => {
    const draft = this.draft();
    if (draft?.kind === 'signal') {
      return draft.signalName.trim() || '(no Signal name)';
    }
    return draft
      ? `${draft.name.trim() || draft.abbreviation.trim() || 'Unnamed Service Point'} · ${draft.countryCode} ${draft.primaryLocationCode}`
      : '';
  });

  protected readonly deleteQuestion = computed(() => {
    const pending = this.pendingDelete();
    return pending ? `Delete ${describe(pending.point)} at ${pending.point.location} m?` : '';
  });
  protected readonly removeQuestion = computed(() => {
    const pending = this.pendingRemove();
    return pending
      ? `Remove ${pending.segmentProfile.segmentProfileId}? Its ${pending.cards} ${pending.cards === 1 ? 'JourneyPoint moves' : 'JourneyPoints move'} to ${pending.targetId}.`
      : '';
  });
  protected readonly keptLocationNote = computed(() => {
    const kept = this.pendingDelete()?.preview.keptLocation;
    return kept
      ? `The location ${kept.countryCode} ${kept.primaryLocationCode} stays, because ${kept.usedBy.timingPointId} in ${kept.usedBy.segmentProfileId} still uses it.`
      : undefined;
  });

  protected readonly label = journeyPointLabel;
  protected readonly dragStartDelay = DRAG_START_DELAY;
  protected readonly confirmDelete = CONFIRM_DELETE;
  protected readonly confirmRemove = CONFIRM_REMOVE;
  protected readonly kindLabels = JOURNEY_POINT_KIND_LABELS;

  protected cardId(key: string): string {
    return `journey-card-${key}`;
  }

  protected select(key: string): void {
    if (this.adding()) {
      return;
    }
    if (key !== this.selectedKey()) {
      this.locationCodeError.set(undefined);
      this.foundKey.set(undefined);
    }
    this.insertingAt.set(undefined);
    this.selectedKey.set(key);
  }

  protected jumpTo(point: JourneyPoint): void {
    this.cancelAdd();
    this.select(point.key);
    this.foundKey.set(point.key);
    this.scrollTo(point.key);
  }

  /**
   * The ghost card, a JourneyPoint card or a Segment boundary was dropped. The drop list counts
   * Segment boundaries, so the positions become counts of cards before they reach the store.
   */
  protected drop(event: CdkDragDrop<unknown, unknown, string | undefined>): void {
    this.hoverGap.set(undefined);
    const entries = this.dragEntries();
    const entry = entries[event.previousIndex];
    const cardsBefore = cardsBeforeAfterSort(entries, event.previousIndex, event.currentIndex);
    if (entry?.segmentProfile) {
      const unmoved = cardsBeforeAfterSort(entries, event.previousIndex, event.previousIndex);
      this.moveBoundary(entry.segmentProfile.segmentIndex, cardsBefore - unmoved);
    } else if (entry?.point) {
      if (cardsBefore !== cardsBeforeAfterSort(entries, event.previousIndex, event.previousIndex)) {
        this.store.moveJourneyPoint(entry.point.key, cardsBefore);
      }
    } else {
      this.gap.set(cardsBefore);
      this.focusGhost();
    }
  }

  protected sorted(event: CdkDragSortEvent<unknown, unknown>): void {
    this.hoverGap.set(
      cardsBeforeAfterSort(this.dragEntries(), event.previousIndex, event.currentIndex),
    );
  }

  /** A Segment boundary moves only between its neighbouring Segment boundaries. */
  protected readonly staysBetweenBoundaries = (index: number, drag: CdkDrag): boolean => {
    const entries = this.dragEntries();
    const own = entries.findIndex((entry) => entry.key === drag.data);
    if (!entries[own]?.segmentProfile) {
      return true;
    }
    const boundaries = entries.flatMap((entry, i) => (entry.segmentProfile ? [i] : []));
    const above = boundaries.filter((i) => i < own).at(-1) ?? -1;
    const next = boundaries.find((i) => i > own) ?? -1;
    return index > above && (next === -1 || index < next);
  };

  /** Whether the Segment boundary may be dragged: not the first, not next to a missing SegmentProfile. */
  protected boundaryMovable(entry: ListEntry): boolean {
    const segmentProfile = entry.segmentProfile;
    return !this.adding() && !!segmentProfile && !!this.boundaryRange(segmentProfile.segmentIndex);
  }

  protected boundaryId(segmentIndex: number): string {
    return `segment-boundary-${segmentIndex}`;
  }

  protected setSegmentView(on: boolean): void {
    this.segmentView.set(on);
    this.boundaryPreview.set(undefined);
    if (!on) {
      this.insertingAt.set(undefined);
    }
  }

  /** Opens the sidebar form that inserts a SegmentProfile above SegmentProfileReference `position`. */
  protected openInsert(position: number): void {
    if (this.adding()) {
      return;
    }
    this.boundaryPreview.set(undefined);
    this.selectedKey.set(undefined);
    this.foundKey.set(undefined);
    this.insertingAt.set(position);
  }

  protected insertSegmentProfile(fields: { readonly length: number; readonly name: string }): void {
    const position = this.insertingAt();
    const segmentProfileId =
      position === undefined
        ? undefined
        : this.store.insertSegmentProfile(position, fields.length, fields.name);
    if (position !== undefined && segmentProfileId) {
      this.insertingAt.set(undefined);
      this.announcement.set(`Inserted ${segmentProfileId}`);
      // The new Segment boundary exists only after the next render.
      afterNextRender(() => this.focusBoundary(position), { injector: this.injector });
    }
  }

  /** Whether the Remove action shows: an inserted SegmentProfile whose JourneyPoints have a place to go. */
  protected boundaryRemovable(entry: ListEntry): boolean {
    const segmentProfile = entry.segmentProfile;
    return (
      !this.adding() &&
      !!segmentProfile?.resolved &&
      segmentProfile.inserted &&
      (this.cardsIn(segmentProfile) === 0 || !!this.neighbour(segmentProfile)?.resolved)
    );
  }

  /** Removes an empty inserted SegmentProfile at once and asks first when it has JourneyPoints. */
  protected requestRemove(segmentProfile: JourneySegmentProfileReference): void {
    const neighbour = this.neighbour(segmentProfile);
    const cards = this.cardsIn(segmentProfile);
    if (this.adding() || !segmentProfile.resolved || !segmentProfile.inserted) {
      return;
    }
    if (cards === 0) {
      this.removeSegmentProfile(segmentProfile, 0, neighbour);
    } else if (neighbour?.resolved) {
      this.pendingRemove.set({
        segmentProfile,
        cards,
        targetId: neighbour.segmentProfileId,
      });
      this.removeDialog()?.open();
    }
  }

  protected removeDialogClosed(result: unknown): void {
    const pending = this.pendingRemove();
    this.pendingRemove.set(undefined);
    if (pending && result === CONFIRM_REMOVE) {
      this.removeSegmentProfile(
        pending.segmentProfile,
        pending.cards,
        this.neighbour(pending.segmentProfile),
      );
    }
  }

  private removeSegmentProfile(
    segmentProfile: JourneySegmentProfileReference,
    cards: number,
    neighbour: JourneySegmentProfileReference | undefined,
  ): void {
    if (!this.store.removeSegmentProfile(segmentProfile.segmentProfileId)) {
      return;
    }
    this.announcement.set(
      cards === 0
        ? `Removed ${segmentProfile.segmentProfileId}`
        : `Removed ${segmentProfile.segmentProfileId}. ${cards} ${cards === 1 ? 'JourneyPoint' : 'JourneyPoints'} moved to ${neighbour?.segmentProfileId}`,
    );
    this.focusBoundary(Math.max(segmentProfile.segmentIndex - 1, 0));
  }

  /** The SegmentProfile above, or the one below when it is the first. */
  private neighbour(
    segmentProfile: JourneySegmentProfileReference,
  ): JourneySegmentProfileReference | undefined {
    const index = segmentProfile.segmentIndex > 0 ? segmentProfile.segmentIndex - 1 : 1;
    return this.store.segmentProfiles().find((candidate) => candidate.segmentIndex === index);
  }

  private cardsIn(segmentProfile: JourneySegmentProfileReference): number {
    return this.journeyPoints().filter(
      (point) => point.segmentIndex === segmentProfile.segmentIndex,
    ).length;
  }

  /** Up or Down previews moving the Segment boundary past one more card. */
  protected nudgeBoundary(segmentIndex: number, direction: -1 | 1): void {
    const range = this.boundaryRange(segmentIndex);
    const current = this.boundaryPreview();
    if (!range || this.adding()) {
      return;
    }
    const before = current?.segmentIndex === segmentIndex ? clampCards(current.cards, range) : 0;
    this.boundaryPreview.set({
      segmentIndex,
      cards: clampCards(before + direction, range),
    });
    this.focusBoundary(segmentIndex);
  }

  protected applyBoundaryPreview(segmentIndex: number): void {
    const preview = this.boundaryPreview();
    this.boundaryPreview.set(undefined);
    if (preview?.segmentIndex === segmentIndex) {
      this.moveBoundary(segmentIndex, preview.cards);
    }
    this.focusBoundary(segmentIndex);
  }

  protected cancelBoundaryPreview(segmentIndex: number): void {
    this.boundaryPreview.set(undefined);
    this.focusBoundary(segmentIndex);
  }

  /** Applies the move to the XML and announces it. */
  private moveBoundary(segmentIndex: number, cards: number): void {
    const range = this.boundaryRange(segmentIndex);
    if (!range || this.adding()) {
      return;
    }
    const moved = this.store.moveSegmentBoundary(segmentIndex, cards);
    if (moved > 0) {
      const target = cards < 0 ? range.below : range.above;
      this.announcement.set(
        `Moved ${moved} ${moved === 1 ? 'JourneyPoint' : 'JourneyPoints'} to ${target.segmentProfileId}`,
      );
    }
  }

  /** Undefined for the first Segment boundary and one next to a SegmentProfile not uploaded. */
  private boundaryRange(segmentIndex: number): BoundaryRange | undefined {
    const segmentProfiles = this.store.segmentProfiles();
    const above = segmentProfiles.find((candidate) => candidate.segmentIndex === segmentIndex - 1);
    const below = segmentProfiles.find((candidate) => candidate.segmentIndex === segmentIndex);
    if (!above?.resolved || !below?.resolved) {
      return undefined;
    }
    const points = this.journeyPoints();
    const count = (segmentProfile: JourneySegmentProfileReference): number =>
      points.filter((point) => point.segmentIndex === segmentProfile.segmentIndex).length;
    return { above, below, aboveCards: count(above), belowCards: count(below) };
  }

  private focusBoundary(segmentIndex: number): void {
    setTimeout(() =>
      this.host.nativeElement
        .querySelector<HTMLElement>(`[id="${this.boundaryId(segmentIndex)}"] [tabindex="0"]`)
        ?.focus(),
    );
  }

  /** A refused code keeps its message until the code changes again. Other fields still apply. */
  protected setLocationCode(key: string, code: LocationCode): void {
    this.locationCodeError.set(describeRefusal(code, this.store.setLocationCode(key, code)));
  }

  protected close(): void {
    this.insertingAt.set(undefined);
    this.selectedKey.set(undefined);
    this.foundKey.set(undefined);
    this.locationCodeError.set(undefined);
    this.cancelAdd();
  }

  protected openAdd(): void {
    this.insertingAt.set(undefined);
    this.boundaryPreview.set(undefined);
    this.selectedKey.set(undefined);
    this.foundKey.set(undefined);
    this.draft.set(undefined);
    this.addError.set(undefined);
    this.adding.set({ step: 'pickType' });
  }

  protected cancelAdd(): void {
    this.adding.set(undefined);
    this.draft.set(undefined);
    this.addError.set(undefined);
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
      this.foundKey.set(result.key);
      this.scrollTo(result.key);
    } else if (draft.kind === 'servicePoint' && result.refusal.reason !== 'noPlace') {
      this.addError.set(describeRefusal(draft, result.refusal));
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
    this.announcement.set(`Deleted ${describe(pending.point)}`);
    if (next) {
      this.focusCard(next.key);
    }
  }

  private focusCard(key: string): void {
    setTimeout(() =>
      this.host.nativeElement
        .querySelector<HTMLElement>(`[id="${this.cardId(key)}"] sbb-card-button`)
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

/** A preview moves a Segment boundary at most past every card of its two SegmentProfiles. */
function clampCards(cards: number, range: BoundaryRange): number {
  return Math.min(range.belowCards, Math.max(-range.aboveCards, cards));
}

/** How many JourneyPoint cards lie above the dragged entry once it sits at `to`. */
function cardsBeforeAfterSort(entries: readonly ListEntry[], from: number, to: number): number {
  const order = [...entries];
  const [dragged] = order.splice(from, 1);
  order.splice(to, 0, dragged);
  return order.slice(0, to).filter((entry) => entry.point).length;
}

/** The JourneyPoint type and label, such as "Service Point Bachtal". */
function describe(point: JourneyPoint): string {
  return `${JOURNEY_POINT_KIND_LABELS[point.kind]} ${journeyPointLabel(point)}`;
}

function describeRefusal(
  code: LocationCode,
  refusal: LocationCodeRefusal | undefined,
): string | undefined {
  switch (refusal?.reason) {
    case undefined:
      return undefined;
    case 'locationCodeIncomplete':
      return 'A location code needs a country code and a primary location code.';
    case 'locationCodeInUse':
      return `${code.countryCode.trim()} ${code.primaryLocationCode.trim()} is already the location code of ${refusal.usedBy}.`;
  }
}
