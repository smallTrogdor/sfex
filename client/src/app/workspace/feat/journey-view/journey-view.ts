import { CdkDrag, CdkDragPlaceholder, CdkDropList, type CdkDragDrop } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  ElementRef,
  inject,
  isDevMode,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { SbbAutocomplete } from '@sbb-esta/lyne-angular/autocomplete';
import { SbbButton, SbbMiniButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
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
import { SbbPopover } from '@sbb-esta/lyne-angular/popover';
import {
  SbbSidebar,
  SbbSidebarCloseButton,
  SbbSidebarContainer,
  SbbSidebarContent,
  SbbSidebarTitle,
} from '@sbb-esta/lyne-angular/sidebar';
import {
  WorkspaceStore,
  type DeletePreview,
  type PrototypeSegmentBoundary,
} from '../../data-access';
import {
  JOURNEY_POINT_KIND_LABELS,
  matchesSearch,
  sharingLocationCode,
  type JourneyPoint,
  type JourneyPointDraft,
  type JourneyPointKind,
  type LocationCode,
  type LocationCodeRefusal,
} from '../../domain';
import { JourneyCard, journeyPointLabel } from './ui/journey-card';
import { JourneyPointTypePicker } from './ui/journey-point-type-picker';
import { NewJourneyPointForm } from './ui/new-journey-point-form';
import { PrototypeSwitcher, type PrototypeVariant } from './ui/prototype-switcher';
import { ServicePointForm } from './ui/service-point-form';
import { SignalForm } from './ui/signal-form';

const MAX_MATCHES = 12;

// PROTOTYPE for #66. Three variants of the Segment view overlay, switchable via `?variant=`, on
// the existing Journey view. Each variant also hides the checkbox in a different place.
const PROTOTYPE_VARIANTS: readonly PrototypeVariant[] = [
  { key: 'A', name: 'Rail beside the cards, checkbox in a view options popover' },
  { key: 'B', name: 'Rules across the list, checkbox in the count line' },
  { key: 'C', name: 'Sticky margin column, toggle on the list edge' },
  { key: 'D', name: 'Rules of B, sticky side line of C' },
];

/** PROTOTYPE for #66: the rail of one SegmentProfile in variant C, as rows of the card grid. */
interface PrototypeRail {
  readonly boundary: PrototypeSegmentBoundary;
  readonly start: number;
  /** How many SegmentProfiles without cards have their label above the first card. */
  readonly emptyAbove: number;
  count: number;
}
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

/** The result of the dialog button that confirms a delete. */
const CONFIRM_DELETE = 'delete';

/** A card of the list, or the ghost card of a JourneyPoint being placed when `point` is missing. */
interface ListEntry {
  readonly key: string;
  readonly point?: JourneyPoint;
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
    NgTemplateOutlet,
    PrototypeSwitcher,
    SbbAutocomplete,
    SbbButton,
    SbbCheckbox,
    SbbDialog,
    SbbDialogActions,
    SbbDialogClose,
    SbbDialogContent,
    SbbDialogTitle,
    SbbFormField,
    SbbMiniButton,
    SbbOption,
    SbbOptionHint,
    SbbPopover,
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
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly ghostCard = viewChild<ElementRef<HTMLElement>>('ghostCard');
  private readonly deleteDialog = viewChild(SbbDialog);

  protected readonly journeyLoaded = this.store.journeyLoaded;
  protected readonly journeyPoints = this.store.journeyPoints;

  // PROTOTYPE for #66, down to `pickVariant`.
  private readonly router = inject(Router);
  private readonly queryParams = toSignal(inject(ActivatedRoute).queryParamMap);
  protected readonly devMode = isDevMode();
  protected readonly variants = PROTOTYPE_VARIANTS;
  protected readonly variant = computed(
    () =>
      PROTOTYPE_VARIANTS.find(({ key }) => key === this.queryParams()?.get('variant')) ??
      PROTOTYPE_VARIANTS[0],
  );
  /** Variants C and D put a line per SegmentProfile in a margin column. */
  protected readonly marginColumn = computed(() => ['C', 'D'].includes(this.variant().key));
  /** Whether the Segment view is on. Off by default, and lost on reload. */
  protected readonly segmentView = signal(false);
  protected readonly boundaries = this.store.prototypeSegmentBoundaries;
  /**
   * Where the Segment boundaries sit in the list: above which card, as which grid rows, and
   * which ones come after the last card.
   */
  protected readonly overlay = computed(() => {
    const boundaries = this.boundaries();
    const above = new Map<string, readonly PrototypeSegmentBoundary[]>();
    const rails: PrototypeRail[] = [];
    let next = 0;
    this.listEntries().forEach(({ key, point }, row) => {
      if (!point) {
        return;
      }
      if (point.segmentIndex >= next) {
        above.set(key, boundaries.slice(next, point.segmentIndex + 1));
        next = point.segmentIndex + 1;
        rails.push({
          boundary: boundaries[point.segmentIndex],
          start: row + 1,
          emptyAbove: (above.get(key)?.length ?? 1) - 1,
          count: 0,
        });
      }
      const rail = rails[rails.length - 1];
      rail.count = row + 2 - rail.start;
    });
    return { above, rails, trailing: boundaries.slice(next) };
  });
  protected readonly prototypeStatus = computed(() =>
    this.segmentView()
      ? `Segment view on, ${this.boundaries().length} Segment boundaries`
      : 'Segment view off',
  );

  protected pickVariant(variant: string): void {
    void this.router.navigate([], {
      queryParams: { variant },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected readonly query = signal('');
  protected readonly selectedKey = signal<string | undefined>(undefined);
  /** The card the last search jumped to. */
  protected readonly foundKey = signal<string | undefined>(undefined);
  protected readonly locationCodeError = signal<string | undefined>(undefined);

  protected readonly adding = signal<AddStep | undefined>(undefined);
  protected readonly draft = signal<JourneyPointDraft | undefined>(undefined);
  protected readonly addError = signal<string | undefined>(undefined);
  /** The ghost card sits in gap n, above JourneyPoint n. */
  protected readonly gap = signal(0);
  /** The gap under the pointer while the user drags the ghost card. */
  protected readonly hoverGap = signal<number | undefined>(undefined);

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

  protected readonly listEntries = computed(() => {
    const entries: ListEntry[] = this.journeyPoints().map((point) => ({ key: point.key, point }));
    if (this.adding()?.step === 'place') {
      entries.splice(this.gap(), 0, { key: 'ghost' });
    }
    return entries;
  });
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
  protected readonly keptLocationNote = computed(() => {
    const kept = this.pendingDelete()?.preview.keptLocation;
    return kept
      ? `The location ${kept.countryCode} ${kept.primaryLocationCode} stays, because ${kept.usedBy.timingPointId} in ${kept.usedBy.segmentProfileId} still uses it.`
      : undefined;
  });

  protected readonly label = journeyPointLabel;
  protected readonly dragStartDelay = DRAG_START_DELAY;
  protected readonly confirmDelete = CONFIRM_DELETE;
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
    this.selectedKey.set(key);
  }

  protected jumpTo(point: JourneyPoint): void {
    this.cancelAdd();
    this.select(point.key);
    this.foundKey.set(point.key);
    this.scrollTo(point.key);
  }

  /** A JourneyPoint card carries its key. The ghost card carries nothing. */
  protected drop(event: CdkDragDrop<unknown, unknown, string | undefined>): void {
    this.hoverGap.set(undefined);
    if (event.item.data === undefined) {
      this.gap.set(event.currentIndex);
      this.focusGhost();
    } else if (event.previousIndex !== event.currentIndex) {
      this.store.moveJourneyPoint(event.item.data, event.currentIndex);
    }
  }

  /** A refused code keeps its message until the code changes again. Other fields still apply. */
  protected setLocationCode(key: string, code: LocationCode): void {
    this.locationCodeError.set(describeRefusal(code, this.store.setLocationCode(key, code)));
  }

  protected close(): void {
    this.selectedKey.set(undefined);
    this.foundKey.set(undefined);
    this.locationCodeError.set(undefined);
    this.cancelAdd();
  }

  protected openAdd(): void {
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
