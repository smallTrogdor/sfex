import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { SbbButton, SbbSecondaryButton, SbbTransparentButton } from '@sbb-esta/lyne-angular/button';
import { SbbHeader, SbbHeaderButton } from '@sbb-esta/lyne-angular/header';
import { SbbNotification } from '@sbb-esta/lyne-angular/notification';
import { SbbTab, SbbTabGroup, SbbTabLabel } from '@sbb-esta/lyne-angular/tabs';
import { type FixtureJourney, type Journey } from '../../domain';
import {
  EditorModeService,
  FixtureStore,
  FixtureValidator,
  LintRunner,
  ProjectionError,
  WorkspaceStore,
  projectFixtureToSfera,
  reverseProjectSferaToFixture,
  type EditorMode,
  type ReverseProjectionWarning,
} from '../../data-access';
import { Export } from '../../feat/export';
import { Import, type ImportToast } from '../../feat/import';
import { RouteEditor } from '../../feat/route-editor';
import { SegmentProfileLibrary } from '../../feat/segment-profile-library';
import { SegmentsEditor } from '../../feat/segments-editor';
import { PointInspector, TimelineEditor } from '../../feat/timeline-editor';
import { TrainCharacteristicsLibrary } from '../../feat/train-characteristics-library';
import { TrainConfig } from '../../feat/train-config';
import { ContextBar } from '../context-bar/context-bar';
import { StatusBar } from '../status-bar/status-bar';

type Mode = EditorMode;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    SbbButton,
    SbbHeader,
    SbbHeaderButton,
    SbbNotification,
    SbbSecondaryButton,
    SbbTab,
    SbbTabGroup,
    SbbTabLabel,
    SbbTransparentButton,
    ContextBar,
    Export,
    Import,
    PointInspector,
    RouteEditor,
    SegmentProfileLibrary,
    SegmentsEditor,
    StatusBar,
    TimelineEditor,
    TrainCharacteristicsLibrary,
    TrainConfig,
  ],
  selector: 'app-workspace-page',
  styleUrl: './workspace-page.scss',
  templateUrl: './workspace-page.html',
  // Workspace-wide services. Provided here so they share the workspace route's
  // lifetime and never accidentally leak across workspaces; features and UI
  // never re-provide them.
  providers: [WorkspaceStore, LintRunner, FixtureStore, FixtureValidator, EditorModeService],
})
export class WorkspacePage {
  readonly #workspaceStore = inject(WorkspaceStore);
  readonly #fixtureStore = inject(FixtureStore);
  readonly #modeService = inject(EditorModeService);
  readonly #switchError = signal<string | null>(null);
  readonly #toast = signal<ImportToast | null>(null);
  readonly #importWarnings = signal<readonly ReverseProjectionWarning[]>([]);
  readonly #showImportWarnings = signal(false);
  readonly #importWarningsDismissed = signal(false);
  protected readonly importFeature = viewChild(Import);
  readonly #hostRef = inject<ElementRef<HTMLElement>>(ElementRef);
  #modeSnapshot: { fixture: FixtureJourney; journey: string } | null = null;

  constructor() {
    // Success toasts auto-dismiss; errors stay until the user closes them.
    let timer: ReturnType<typeof setTimeout> | undefined;
    effect((cleanup) => {
      const current = this.#toast();
      if (current?.severity === 'success') {
        timer = setTimeout(() => this.#toast.set(null), 5000);
      }
      cleanup(() => clearTimeout(timer));
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }

  protected readonly hasJourney = this.#workspaceStore.hasJourney;
  protected readonly mode = this.#modeService.mode;
  protected readonly switchError = this.#switchError.asReadonly();
  protected readonly toast = this.#toast.asReadonly();
  protected readonly importWarnings = this.#importWarnings.asReadonly();
  protected readonly showImportWarnings = this.#showImportWarnings.asReadonly();
  protected readonly importWarningsOpen = computed(
    () => this.#importWarnings().length > 0 && !this.#importWarningsDismissed(),
  );

  // Show the unified empty state only when no journey exists in either mode
  // and the user has not yet started importing. Fixture mode is editable
  // without a projected JP, so a non-empty timeline is already "a journey".
  protected readonly showNoJourneyEmptyState = computed(() => {
    if (this.hasJourney()) return false;
    if (this.mode() === 'fixture') {
      const fixture = this.#fixtureStore;
      return fixture.timeline().length === 0 && fixture.segments().length === 0;
    }
    return true;
  });

  protected startBlankJourneyProfile(): void {
    this.#workspaceStore.createBlankJourney();
  }

  protected triggerImport(): void {
    // Delegates to the Import feature's file picker without hoisting its
    // native-input viewchild into the shell.
    this.importFeature()?.pickFiles();
  }

  protected onToast(message: ImportToast): void {
    this.#toast.set(message);
  }

  protected clearToast(): void {
    this.#toast.set(null);
  }

  protected onWarnings(warnings: readonly ReverseProjectionWarning[]): void {
    this.#importWarnings.set(warnings);
    this.#showImportWarnings.set(false);
    this.#importWarningsDismissed.set(false);
  }

  protected toggleImportWarnings(): void {
    this.#showImportWarnings.update((value) => !value);
  }

  protected dismissImportWarnings(): void {
    this.#importWarningsDismissed.set(true);
  }

  protected requestDiagnostics(): void {
    const disclosure = this.#hostRef.nativeElement.querySelector<HTMLElement>(
      '#diagnostics-disclosure',
    );
    if (!disclosure) return;
    if (disclosure.getAttribute('aria-expanded') !== 'true') disclosure.click();
    disclosure.focus();
  }

  protected focusFirstIdentityField(): void {
    const field = this.#hostRef.nativeElement.querySelector<HTMLInputElement>('#otn-company');
    field?.focus();
  }

  protected switchTo(mode: Mode): void {
    if (mode === this.mode()) return;
    this.#switchError.set(null);
    if (mode === 'advanced') {
      try {
        const projected = projectFixtureToSfera({
          trainConfig: this.#fixtureStore.trainConfig(),
          timeline: [...this.#fixtureStore.timeline()],
          segments: [...this.#fixtureStore.segments()],
        });
        const journey: Journey = {
          journeyProfile: projected.journeyProfile,
          segmentProfiles: [...projected.segmentProfiles],
          trainCharacteristics: [...projected.trainCharacteristics],
        };
        this.#modeSnapshot = {
          fixture: structuredClone({
            trainConfig: this.#fixtureStore.trainConfig(),
            timeline: [...this.#fixtureStore.timeline()],
            segments: [...this.#fixtureStore.segments()],
          }),
          journey: JSON.stringify(journey),
        };
        this.#workspaceStore.replaceJourney(journey, false);
        this.#modeService.set('advanced');
      } catch (error) {
        const message =
          error instanceof ProjectionError
            ? error.message
            : error instanceof Error
              ? error.message
              : 'Could not project the fixture.';
        this.#switchError.set(`Cannot switch to Full SFERA: ${message}`);
      }
      return;
    }
    const currentJourney: Journey = {
      journeyProfile: this.#workspaceStore.journeyProfile(),
      segmentProfiles: [...this.#workspaceStore.segmentProfiles()],
      trainCharacteristics: [...this.#workspaceStore.trainCharacteristics()],
    };
    if (this.#modeSnapshot?.journey === JSON.stringify(currentJourney)) {
      this.#fixtureStore.replaceFixture(this.#modeSnapshot.fixture, false);
      this.#modeService.set('fixture');
      return;
    }
    const result = reverseProjectSferaToFixture(currentJourney);
    if (result.outcome === 'advanced-only') {
      this.#switchError.set(
        `Cannot switch to Guided: ${result.reason}${
          result.offendingId ? ` (${result.offendingId})` : ''
        }`,
      );
      return;
    }
    this.#fixtureStore.replaceFixture(result.fixture, false);
    this.#modeService.set('fixture');
  }
}
