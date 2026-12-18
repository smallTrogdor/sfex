import { CdkDrag, CdkDragPlaceholder, CdkDropList, type CdkDragDrop } from '@angular/cdk/drag-drop';
import { Component, computed, ElementRef, inject, output, signal, viewChild } from '@angular/core';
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
import { SbbTab, SbbTabContent, SbbTabGroup, SbbTabLabel } from '@sbb-esta/lyne-angular/tabs';
import { WorkspaceStore, type DeletePreview } from '../../data-access';
import {
  defaultTimeDate,
  localTimeAt,
  matchesSearch,
  timingPointIdOccurrences,
  type JourneyPoint,
  type JourneyPointDraft,
  type JourneyPointKind,
  type LocationCode,
  type LocationCodeRefusal,
  type MoveRefusal,
  type RangeBoundary,
  type TimingPointIdRefusal,
  type TrainCharacteristicsRange,
  type TrainCharacteristicsTab,
} from '../../domain';
import { browserTimeZone, injectMessages, type Messages } from '../../util';
import { layOutSegmentView, type ListEntry } from './segment-view-layout';
import { JourneyRow, journeyPointLabel } from './ui/journey-row';
import { JourneyPointTitle } from './ui/journey-point-title';
import { JourneyPointTypePicker } from './ui/journey-point-type-picker';
import { NewJourneyPointForm } from './ui/new-journey-point-form';
import { ServicePointForm } from './ui/service-point-form';
import { SignalForm } from './ui/signal-form';
import { StopTypeForm } from './ui/stop-type-form';
import { TimesForm } from './ui/times-form';
import {
  TrainCharacteristicsPanel,
  type TrainCharacteristicsEdit,
} from './ui/train-characteristics-panel';
import { ViewSettings } from './ui/view-settings';

const MAX_MATCHES = 12;
/**
 * How long a Row must be pressed before it drags, in milliseconds. A mouse drags at once. A
 * finger holds the Row first, so that a swipe still scrolls the list.
 */
const DRAG_START_DELAY = { mouse: 0, touch: 400 } as const;

/** The user picks a type, fills in the form, then places the ghost row in the list. */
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

/** The tabs of a ServicePoint's sidebar, in order. */
const SIDEBAR_TABS = ['basic', 'type', 'times'] as const;

type ServicePointTab = (typeof SIDEBAR_TABS)[number];

/**
 * The JourneyView: a Row per JourneyPoint in JourneyOrder, a search that jumps to a Row, and a
 * sidebar that edits the selected Row or adds a JourneyPoint. Every change applies to the XML at
 * once. The SegmentView is a layer on it that shows where each SegmentProfile begins and ends.
 * The TrainCharacteristics view is a second layer that shows which TrainCharacteristics applies
 * where, and its sidebar edits them.
 */
@Component({
  imports: [
    CdkDrag,
    CdkDragPlaceholder,
    CdkDropList,
    JourneyRow,
    JourneyPointTitle,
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
    SbbTab,
    SbbTabContent,
    SbbTabGroup,
    SbbTabLabel,
    ServicePointForm,
    SignalForm,
    StopTypeForm,
    TimesForm,
    TrainCharacteristicsPanel,
    ViewSettings,
  ],
  selector: 'app-journey-view',
  styleUrls: ['./journey-view.scss', './range-views.scss'],
  templateUrl: './journey-view.html',
})
export class JourneyView {
  /** Asks for the file picker of the FileExplorer, to upload a TrainCharacteristics. */
  readonly uploadFiles = output<void>();
  /** Asks for the FileExplorer, when no Journey file set is loaded. */
  readonly openFileExplorer = output<void>();

  protected readonly store = inject(WorkspaceStore);
  protected readonly m = injectMessages();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly ghostRow = viewChild<ElementRef<HTMLElement>>('ghostRow');
  private readonly deleteDialog = viewChild(SbbDialog);

  protected readonly journeyFileSetLoaded = this.store.journeyFileSetLoaded;
  protected readonly journeyPoints = this.store.journeyPoints;

  protected readonly query = signal('');
  protected readonly selectedKey = signal<string | undefined>(undefined);
  /** The Row the last search jumped to. */
  protected readonly foundKey = signal<string | undefined>(undefined);
  /** Why the last location code of the selected ServicePoint was refused. */
  private readonly locationCodeRefusal = signal<RefusedLocationCode | undefined>(undefined);
  private readonly timingPointIdRefusal = signal<TimingPointIdRefusal | undefined>(undefined);
  /** Why the last drop into another SegmentProfile was refused. The Row went back to its place. */
  private readonly moveRefusal = signal<MoveRefusal | undefined>(undefined);

  protected readonly adding = signal<AddStep | undefined>(undefined);
  protected readonly draft = signal<JourneyPointDraft | undefined>(undefined);
  /** Why the location code of the draft was refused when the user inserted it. */
  protected readonly addRefusal = signal<RefusedLocationCode | undefined>(undefined);
  /** The ghost row sits in gap n, above JourneyPoint n. */
  protected readonly gap = signal(0);
  /** The gap under the pointer while the user drags the ghost row. */
  protected readonly hoverGap = signal<number | undefined>(undefined);

  /** Whether the SegmentView is on. It is off again after a reload. */
  protected readonly segmentView = signal(false);
  /** Whether the TrainCharacteristics view is on. It is off again after a reload. */
  protected readonly trainCharacteristicsView = signal(false);
  /** The first SegmentProfileReference of the range whose RangeLine is selected. */
  private readonly selectedRangeStart = signal<number | undefined>(undefined);
  /**
   * The tab of the sidebar of the TrainCharacteristics view. It stays when the user selects another
   * line.
   */
  protected readonly trainCharacteristicsTab = signal<TrainCharacteristicsTab>('train');
  /** Whether the Rows show the differences from planned times. They do again after a reload. */
  protected readonly showTimeDifferences = signal(true);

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
  /** The title of the add flow. A selected JourneyPoint has its label and its kind instead. */
  protected readonly addTitle = computed(() => {
    const add = this.adding();
    const m = this.m().journeyView;
    if (!add) {
      return '';
    }
    return add.step === 'pickType' ? m.addJourneyPoint : m.newKind(add.kind);
  });
  /** The tab of a ServicePoint's sidebar. It stays when the user selects another ServicePoint. */
  protected readonly sidebarTab = signal<ServicePointTab>('basic');
  /** The tab the tab group opens with, when the user selects a ServicePoint after a Signal. */
  protected readonly sidebarTabIndex = computed(() => SIDEBAR_TABS.indexOf(this.sidebarTab()));
  /** The Delete button shows for a Signal, and for a ServicePoint on the Basic tab only. */
  protected readonly deletable = computed(() => {
    const point = this.selected();
    return point?.kind === 'signal' || this.sidebarTab() === 'basic' ? point : undefined;
  });
  /** The date a new time of the selected ServicePoint starts on. */
  protected readonly defaultTimeDate = computed(() => {
    const servicePoint = this.selectedServicePoint();
    const timeZone = browserTimeZone();
    return (
      (servicePoint && defaultTimeDate(this.journeyPoints(), servicePoint.key, timeZone)) ??
      localTimeAt(Date.now(), timeZone).date
    );
  });
  /** How often the TP_ID of the selected ServicePoint occurs in the Journey. */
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

  protected readonly listEntries = computed(() => {
    const entries: ListEntry[] = this.journeyPoints().map((point) => ({ key: point.key, point }));
    if (this.adding()?.step === 'place') {
      entries.splice(this.gap(), 0, { key: 'ghost' });
    }
    return entries;
  });
  /** The Rows and the ghost row, and with the SegmentView on the RangeBoundaries too. */
  protected readonly listItems = computed(() =>
    layOutSegmentView(
      this.listEntries(),
      this.segmentView() ? this.store.segmentViewBoundaries() : [],
    ),
  );
  /** Whether the JourneyProfile has no TrainCharacteristicsRef. The flap is hollow then. */
  protected readonly noTrainCharacteristicsRef = computed(() =>
    this.store.trainCharacteristicsRanges().every((range) => range.kind === 'uncovered'),
  );
  protected readonly selectedRange = computed(() =>
    this.store
      .trainCharacteristicsRanges()
      .find((range) => range.start === this.selectedRangeStart()),
  );
  protected readonly selectedTrainCharacteristics = computed(() => {
    const range = this.selectedRange();
    const fileName = range?.kind === 'referenced' ? range.fileName : undefined;
    return this.store.trainCharacteristics().find((tc) => tc.fileName === fileName);
  });
  /** How many SegmentProfileReferences the ranges of the selected TrainCharacteristics cover. */
  protected readonly segmentsReferring = computed(() => {
    const fileName = this.selectedTrainCharacteristics()?.fileName;
    return this.store
      .trainCharacteristicsRanges()
      .filter((range) => range.kind === 'referenced' && range.fileName === fileName)
      .reduce((sum, range) => sum + range.end - range.start, 0);
  });
  protected readonly segmentCount = computed(() => this.store.segmentViewBoundaries().length);
  /**
   * The RangeLines of the TrainCharacteristics view, in grid rows of the list. A line spans the
   * Rows of its range, the ghost row among them, and the placeholders of the SegmentView.
   */
  protected readonly trainCharacteristicsLines = computed(() => {
    if (!this.trainCharacteristicsView()) {
      return [];
    }
    const ranges = this.store.trainCharacteristicsRanges();
    const lines: { key: string; range: TrainCharacteristicsRange; start: number; end: number }[] =
      [];
    let gridRow = 1;
    let segment = 0;
    for (const item of this.listItems()) {
      if (item.kind === 'rangeLine') {
        continue;
      }
      if (item.kind === 'row') {
        segment = item.point.segmentIndex;
      } else if (item.kind === 'withoutRows') {
        segment = item.boundary.segmentIndex;
      }
      const range = ranges.find(({ start, end }) => start <= segment && segment < end);
      const last = lines.at(-1);
      if (range && last?.range === range && last.end === gridRow) {
        last.end = gridRow + 1;
      } else if (range) {
        lines.push({
          key: `${range.kind}-${range.start}-${gridRow}`,
          range,
          start: gridRow,
          end: gridRow + 1,
        });
      }
      gridRow += 1;
    }
    return lines;
  });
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

  /** The whole label of a RangeLine, for the tooltip of a label that does not fit. */
  protected boundaryTitle({ length, name, segmentProfileId }: RangeBoundary): string {
    return [length && `${length} m`, name, segmentProfileId].filter(Boolean).join(' · ');
  }

  /** What a screen reader announces for a RangeLine of the TrainCharacteristics view. */
  protected trainCharacteristicsLineLabel(range: TrainCharacteristicsRange): string {
    return this.m().trainCharacteristics.lineLabel(
      range.kind === 'referenced' ? range.ref.id : undefined,
    );
  }

  /**
   * Switches the TrainCharacteristics view on or off. While the JourneyProfile has no
   * TrainCharacteristicsRef, it switches the view on and opens the sidebar of the whole Journey.
   */
  protected toggleTrainCharacteristicsView(): void {
    const uncovered = this.store.trainCharacteristicsRanges()[0];
    if (this.noTrainCharacteristicsRef() && uncovered) {
      this.trainCharacteristicsView.set(true);
      this.selectRange(uncovered);
    } else {
      this.trainCharacteristicsView.set(!this.trainCharacteristicsView());
    }
  }

  /** Opens the sidebar of a RangeLine. It closes the sidebar of a Row and the add flow. */
  protected selectRange(range: TrainCharacteristicsRange): void {
    this.cancelAdd();
    this.selectedKey.set(undefined);
    this.foundKey.set(undefined);
    this.selectedRangeStart.set(range.start);
  }

  protected editTrainCharacteristics({ fileName, field, value }: TrainCharacteristicsEdit): void {
    this.store.setTrainCharacteristicsValue(fileName, field, value);
  }

  /**
   * Opens the file picker of the FileExplorer. From an uncovered range, the TrainCharacteristics
   * it brings applies from the first SegmentProfileReference of the range.
   */
  protected uploadTrainCharacteristics(range: TrainCharacteristicsRange): void {
    this.store.awaitTrainCharacteristicsUpload(range);
    this.uploadFiles.emit();
  }

  /** The sidebar then shows the new TrainCharacteristics, whose range starts where this one did. */
  protected createTrainCharacteristics(range: TrainCharacteristicsRange): void {
    this.store.createTrainCharacteristics(range);
  }

  protected label(point: JourneyPoint): string {
    return journeyPointLabel(point, this.m().journeyView.noSignalName);
  }

  protected rowId(key: string): string {
    return `journey-row-${key}`;
  }

  /** The tab change event of Lyne carries the index of the tab the user chose. */
  protected selectTab(event: Event): void {
    const tab = SIDEBAR_TABS[(event as Event & { activeIndex: number }).activeIndex];
    if (tab) {
      this.sidebarTab.set(tab);
    }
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
    this.selectedRangeStart.set(undefined);
  }

  protected jumpTo(point: JourneyPoint): void {
    this.cancelAdd();
    this.select(point.key);
    this.foundKey.set(point.key);
    this.scrollTo(point.key);
  }

  /**
   * The Row of a JourneyPoint carries its key. The ghost row carries nothing. A refused move keeps its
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

  /** A changed TP_ID changes the key of the Row, so the selection follows it. */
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
    this.selectedRangeStart.set(undefined);
    this.selectedKey.set(undefined);
    this.foundKey.set(undefined);
    this.locationCodeRefusal.set(undefined);
    this.timingPointIdRefusal.set(undefined);
    this.cancelAdd();
  }

  protected openAdd(): void {
    this.selectedRangeStart.set(undefined);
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

  /** Puts the ghost row in the middle of the Rows the user currently sees. */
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

  /** Adds the draft at the ghost row and opens the new JourneyPoint in the edit sidebar. */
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

  /** Asks before deleting. Not available while a ghost row is being placed. */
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
   * sidebar and moves focus to the next Row, or the previous one when the deleted Row was last.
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
      this.focusRow(next.key);
    }
  }

  private focusRow(key: string): void {
    setTimeout(() =>
      this.host.nativeElement
        .querySelector<HTMLElement>(`[id="${this.rowId(key)}"] button`)
        ?.focus(),
    );
  }

  private middleVisibleGap(): number {
    const host = this.host.nativeElement;
    const frame = host.querySelector('.frame')?.getBoundingClientRect();
    const top = Math.max(frame?.top ?? 0, 0);
    const bottom = Math.min(frame?.bottom ?? window.innerHeight, window.innerHeight);
    const visible = this.journeyPoints().flatMap((point, index) => {
      const rect = host.querySelector(`[id="${this.rowId(point.key)}"]`)?.getBoundingClientRect();
      return rect && rect.bottom > top && rect.top < bottom ? [index] : [];
    });
    return visible[Math.floor(visible.length / 2)] ?? 0;
  }

  private scrollTo(key: string): void {
    // Wait for the sidebar to open, which narrows the list, before scrolling.
    setTimeout(() =>
      this.host.nativeElement
        .querySelector(`[id="${this.rowId(key)}"]`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
    );
  }

  private focusGhost(): void {
    setTimeout(() => {
      const ghost = this.ghostRow()?.nativeElement;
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
