// PROTOTYPE (prototype/add-flow-main): three variants of adding a Service Point or Signal, switched
// with ?variant= on the existing route. Everything else is the Journey view as on main.
//   A  Add sidebar, drag card: Add opens the sidebar, the user fills in the JourneyPoint, then drags a
//      card from the sidebar into the Journey view.
//   B  Insert between cards: a + between two cards opens the sidebar for that gap. No dragging.
//   C  Ghost card: Add and the same form, then the JourneyPoint appears as a dashed card in the list.
//      The user drags it or moves it with the arrow keys, then inserts it.

import {
  CdkDrag,
  CdkDragPlaceholder,
  CdkDropList,
  type CdkDragDrop,
  type CdkDragEnter,
  type CdkDragSortEvent,
} from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbAutocomplete } from '@sbb-esta/lyne-angular/autocomplete';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbOption, SbbOptionHint } from '@sbb-esta/lyne-angular/option';
import {
  SbbSidebar,
  SbbSidebarCloseButton,
  SbbSidebarContainer,
  SbbSidebarContent,
  SbbSidebarTitle,
} from '@sbb-esta/lyne-angular/sidebar';
import { map } from 'rxjs';
import { PrototypeSwitcher, type PrototypeVariant } from '../../../shared/ui/prototype-switcher';
import { WorkspaceStore, type AddRefusal } from '../../data-access';
import {
  matchesSearch,
  sharingLocationCode,
  type JourneyPointDraft,
  type JourneyRow,
  type LocationCode,
  type LocationCodeRefusal,
} from '../../domain';
import { JourneyPointTypePicker, type JourneyPointKind } from './ui/journey-point-type-picker';
import { JourneyCard, rowLabel } from './ui/journey-card';
import { NewJourneyPointForm } from './ui/new-journey-point-form';
import { ServicePointForm } from './ui/service-point-form';
import { SignalForm } from './ui/signal-form';

const MAX_MATCHES = 12;
/** How long a card must be pressed before it drags, in milliseconds. A shorter press selects it. */
const LONG_PRESS = 400;

const VARIANTS: readonly PrototypeVariant[] = [
  { key: 'A', name: 'Add sidebar, drag card' },
  { key: 'B', name: 'Insert between cards' },
  { key: 'C', name: 'Ghost card' },
];

const KIND_LABELS: Readonly<Record<JourneyPointKind, string>> = {
  servicePoint: 'Service Point',
  signal: 'Signal',
};

type AddStep =
  | { readonly step: 'pickType' }
  | { readonly step: 'fill'; readonly kind: JourneyPointKind }
  /** Variant C only: the ghost card is in the list. */
  | { readonly step: 'place'; readonly kind: JourneyPointKind };

/** A row key, the card from the add sidebar (A), or the ghost card (C). */
type DragData = string | { readonly type: 'new' } | { readonly type: 'ghost' };

type ListEntry =
  | { readonly type: 'row'; readonly key: string; readonly row: JourneyRow }
  | { readonly type: 'ghost'; readonly key: string };

/**
 * The Journey view: a card per Service Point and Signal in journey order, a search that jumps to
 * a card, and a sidebar that edits the selected card. Every change applies to the XML at once.
 */
@Component({
  imports: [
    CdkDrag,
    CdkDragPlaceholder,
    CdkDropList,
    JourneyPointTypePicker,
    JourneyCard,
    NewJourneyPointForm,
    NgTemplateOutlet,
    PrototypeSwitcher,
    SbbAutocomplete,
    SbbButton,
    SbbFormField,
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
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly router = inject(Router);
  private readonly ghostCard = viewChild<ElementRef<HTMLElement>>('ghostCard');

  protected readonly journeyLoaded = this.store.journeyLoaded;
  protected readonly rows = this.store.rows;

  protected readonly query = signal('');
  protected readonly selectedKey = signal<string | undefined>(undefined);
  /** The card the last search jumped to. */
  protected readonly foundKey = signal<string | undefined>(undefined);
  protected readonly locationCodeError = signal<string | undefined>(undefined);

  protected readonly selected = computed(() =>
    this.rows().find((row) => row.key === this.selectedKey()),
  );
  protected readonly selectedServicePoint = computed(() => {
    const row = this.selected();
    return row?.kind === 'servicePoint' ? row : undefined;
  });
  protected readonly selectedSignal = computed(() => {
    const row = this.selected();
    return row?.kind === 'signal' ? row : undefined;
  });
  protected readonly title = computed(() => {
    const add = this.adding();
    if (add) {
      return add.step === 'pickType' ? 'Add a JourneyPoint' : `New ${KIND_LABELS[add.kind]}`;
    }
    const row = this.selected();
    return row
      ? `${row.kind === 'servicePoint' ? 'Service Point' : 'Signal'}: ${rowLabel(row)}`
      : '';
  });
  protected readonly sharedWith = computed(() => {
    const servicePoint = this.selectedServicePoint();
    return servicePoint
      ? sharingLocationCode(this.rows(), servicePoint).map(
          (other) => `${rowLabel(other)} at ${other.location} m`,
        )
      : [];
  });

  protected readonly matches = computed(() =>
    this.rows()
      .filter((row) => matchesSearch(row, this.query()))
      .slice(0, MAX_MATCHES),
  );
  protected readonly servicePointCount = computed(
    () => this.rows().filter((row) => row.kind === 'servicePoint').length,
  );
  protected readonly signalCount = computed(() => this.rows().length - this.servicePointCount());

  protected readonly label = rowLabel;
  protected readonly longPress = LONG_PRESS;

  // Prototype variants and the add flow. Gap n sits above card n; gap rows().length is the end.
  protected readonly variants = VARIANTS;
  protected readonly variant = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(
      map((params) => {
        const key = params.get('variant');
        return VARIANTS.some((variant) => variant.key === key) ? (key as string) : 'A';
      }),
    ),
    { initialValue: 'A' },
  );
  protected readonly adding = signal<AddStep | undefined>(undefined);
  protected readonly draft = signal<JourneyPointDraft | undefined>(undefined);
  protected readonly addError = signal<string | undefined>(undefined);
  /** Variant B: the gap the user chose. Variant C: where the ghost card sits. */
  protected readonly gap = signal<number | undefined>(undefined);
  /** The gap under the pointer while the user drags the card (A) or the ghost card (C). */
  protected readonly hoverGap = signal<number | undefined>(undefined);

  protected readonly ghostShown = computed(() => this.adding()?.step === 'place');
  protected readonly listEntries = computed<readonly ListEntry[]>(() => {
    const entries: ListEntry[] = this.rows().map((row) => ({ type: 'row', key: row.key, row }));
    const gap = this.gap();
    if (this.ghostShown() && gap !== undefined) {
      entries.splice(gap, 0, { type: 'ghost', key: '__ghost' });
    }
    return entries;
  });
  protected readonly preview = computed(() => {
    const gap = this.hoverGap() ?? this.gap();
    if (gap === undefined) {
      return undefined;
    }
    const target = this.store.previewAdd(gap);
    return target && { ...target, above: this.rows()[gap - 1], below: this.rows()[gap] };
  });
  protected readonly draftLabel = computed(() => {
    const draft = this.draft();
    if (!draft) {
      return 'Fill in the location code first';
    }
    if (draft.kind === 'signal') {
      return draft.signalName.trim() || '(no Signal name)';
    }
    const name = draft.name.trim() || draft.abbreviation.trim() || 'Unnamed Service Point';
    return `${name} · ${draft.countryCode} ${draft.primaryLocationCode}`;
  });
  protected readonly newCard: DragData = { type: 'new' };
  protected readonly ghost: DragData = { type: 'ghost' };
  /** The sidebar list only lends its card. Nothing drops into it. */
  protected readonly nothingEnters = () => false;

  constructor() {
    // Switching variants drops a half-finished add.
    effect(() => {
      this.variant();
      this.cancelAdd();
    });
  }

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

  protected jumpTo(row: JourneyRow): void {
    this.cancelAdd();
    this.select(row.key);
    this.foundKey.set(row.key);
    this.scrollTo(row.key);
  }

  protected drop(event: CdkDragDrop<unknown, unknown, DragData>): void {
    const data = event.item.data;
    this.hoverGap.set(undefined);
    if (typeof data === 'string') {
      if (event.previousIndex !== event.currentIndex) {
        this.store.moveRow(data, event.currentIndex);
      }
    } else if (data.type === 'ghost') {
      this.gap.set(event.currentIndex);
      this.focusGhost();
    } else {
      this.commitAt(event.currentIndex);
    }
  }

  protected sorted(event: CdkDragSortEvent<unknown, DragData>): void {
    if (typeof event.item.data !== 'string') {
      this.hoverGap.set(event.currentIndex);
    }
  }

  protected entered(event: CdkDragEnter<unknown, DragData>): void {
    if (typeof event.item.data !== 'string') {
      this.hoverGap.set(event.currentIndex);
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

  // Add flow

  protected changeVariant(key: string): void {
    void this.router.navigate([], {
      queryParams: { variant: key },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  /** Variants A and C: the Add button. Variant B: the + at a gap. */
  protected openAdd(gap?: number): void {
    this.selectedKey.set(undefined);
    this.foundKey.set(undefined);
    this.draft.set(undefined);
    this.addError.set(undefined);
    this.hoverGap.set(undefined);
    this.gap.set(gap);
    this.adding.set({ step: 'pickType' });
  }

  protected pickType(kind: JourneyPointKind): void {
    this.adding.set({ step: 'fill', kind });
  }

  protected backToTypes(): void {
    this.adding.set({ step: 'pickType' });
    this.draft.set(undefined);
    this.addError.set(undefined);
  }

  protected cancelAdd(): void {
    this.adding.set(undefined);
    this.draft.set(undefined);
    this.addError.set(undefined);
    this.gap.set(undefined);
    this.hoverGap.set(undefined);
  }

  /** Variant C: puts the ghost card in the middle of the cards the user currently sees. */
  protected placeGhost(): void {
    const add = this.adding();
    if (add?.step !== 'fill' || !this.draft()) {
      return;
    }
    this.gap.set(this.middleVisibleGap());
    this.adding.set({ step: 'place', kind: add.kind });
    this.focusGhost();
  }

  /** The gap above the middle card of those inside the visible part of the list. */
  private middleVisibleGap(): number {
    const host = this.host.nativeElement;
    const frame = host.querySelector('.frame')?.getBoundingClientRect();
    const top = Math.max(frame?.top ?? 0, 0);
    const bottom = Math.min(frame?.bottom ?? window.innerHeight, window.innerHeight);
    const visible = this.rows().flatMap((row, index) => {
      const rect = host.querySelector(`[id="${this.cardId(row.key)}"]`)?.getBoundingClientRect();
      return rect && rect.bottom > top && rect.top < bottom ? [index] : [];
    });
    return visible[Math.floor(visible.length / 2)] ?? 0;
  }

  protected moveGhost(delta: number): void {
    this.gap.set(Math.min(this.rows().length, Math.max(0, (this.gap() ?? 0) + delta)));
    this.focusGhost();
  }

  protected ghostKey(event: KeyboardEvent): void {
    const actions: Record<string, () => void> = {
      ArrowUp: () => this.moveGhost(-1),
      ArrowDown: () => this.moveGhost(1),
      Enter: () => this.commitAt(this.gap()),
      Escape: () => this.cancelAdd(),
    };
    if (actions[event.key]) {
      event.preventDefault();
      actions[event.key]();
    }
  }

  /** Adds the draft at the gap and opens the new JourneyPoint in the edit sidebar. */
  protected commitAt(gap: number | undefined): void {
    const draft = this.draft();
    if (!draft || gap === undefined) {
      return;
    }
    const result = this.store.addJourneyPoint(draft, gap);
    if (!result.ok) {
      this.addError.set(describeAddRefusal(draft, result.refusal));
      return;
    }
    this.cancelAdd();
    this.selectedKey.set(result.key);
    this.foundKey.set(result.key);
    this.scrollTo(result.key);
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

function describeAddRefusal(draft: JourneyPointDraft, refusal: AddRefusal): string | undefined {
  if (refusal.reason === 'noPlace') {
    return 'The Journey has no SegmentProfile to add to.';
  }
  return draft.kind === 'servicePoint' ? describeRefusal(draft, refusal) : undefined;
}
