import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SbbIcon } from '@sbb-esta/lyne-angular/icon';
import { SbbChipLabel } from '@sbb-esta/lyne-angular/chip-label';
import { SbbToggle, SbbToggleOption } from '@sbb-esta/lyne-angular/toggle';
import { SbbTransparentButton } from '@sbb-esta/lyne-angular/button';
import { SbbNotification } from '@sbb-esta/lyne-angular/notification';
import {
  EditorModeService,
  FixtureStore,
  FixtureValidator,
  LintRunner,
  WorkspaceStore,
  type EditorMode,
} from '../../data-access';
import { describeJourneyProfile } from '../../domain';

/**
 * Context bar: a fixed band under the header that answers "what am I
 * editing, and is it ok?". Owns three things:
 *
 * - **Identity chip**. Summarises the loaded journey (OTN or TAF/TAP). Shows
 *   "Untitled journey" with a focus-first-field link when the journey has no
 *   train identification yet.
 * - **View switch**. User-facing labels are "Guided" (fixture) and
 *   "Full SFERA" (advanced). The domain/service terms stay `fixture` /
 *   `advanced` until the glossary decision lands.
 * - **Validation summary**. Reads `FixtureValidator` (Guided) or `LintRunner`
 *   (Full SFERA); clicking the button is a request the parent (the shell)
 *   translates into "open the diagnostics panel owned by the status bar".
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-context-bar',
  templateUrl: './context-bar.html',
  styleUrl: './context-bar.scss',
  imports: [
    FormsModule,
    SbbIcon,
    SbbChipLabel,
    SbbToggle,
    SbbToggleOption,
    SbbTransparentButton,
    SbbNotification,
  ],
  host: { role: 'region', 'aria-label': 'Journey context' },
})
export class ContextBar {
  readonly #workspaceStore = inject(WorkspaceStore);
  readonly #fixtureStore = inject(FixtureStore);
  readonly #modeService = inject(EditorModeService);
  readonly #fixtureValidator = inject(FixtureValidator);
  readonly #lintRunner = inject(LintRunner);

  /** Current switch-mode error, controlled by the shell. */
  readonly switchError = input<string | null>(null);

  readonly switchMode = output<EditorMode>();
  readonly focusFirstIdentityField = output<void>();
  readonly showDiagnostics = output<void>();

  protected readonly hasJourney = this.#workspaceStore.hasJourney;
  protected readonly mode = this.#modeService.mode;

  protected readonly identityLabel = computed(() => {
    if (this.mode() === 'fixture') {
      const otn = this.#fixtureStore.trainConfig().trainIdentification.otn;
      const tafTap = this.#fixtureStore.trainConfig().trainIdentification.tafTap;
      const otnParts = [otn.company, otn.operationalTrainNumber, otn.startDate].filter(
        (value) => (value ?? '').trim() !== '',
      );
      if (otnParts.length > 0) return `OTN ${otnParts.join(' · ')}`;
      if (tafTap?.coreId) return `TAF/TAP ${tafTap.coreId}`;
      return null;
    }
    if (!this.hasJourney()) return null;
    return describeJourneyProfile(this.#workspaceStore.journeyProfile());
  });

  protected readonly validationSummary = computed(() => {
    const isFixture = this.mode() === 'fixture';
    if (isFixture) {
      const { errors, warnings, infos } = this.#fixtureValidator.counts();
      return summarise(errors, warnings, infos);
    }
    if (!this.hasJourney()) return { tone: 'muted' as const, label: 'No journey loaded' };
    const diagnostics = this.#lintRunner.diagnostics();
    let errors = 0;
    let warnings = 0;
    let infos = 0;
    for (const item of diagnostics) {
      if (item.severity === 'error') errors += 1;
      else if (item.severity === 'warning') warnings += 1;
      else infos += 1;
    }
    return summarise(errors, warnings, infos);
  });

  protected onToggle(value: EditorMode | string | null | undefined): void {
    if (value !== 'fixture' && value !== 'advanced') return;
    if (value === this.mode()) return;
    this.switchMode.emit(value);
  }

  protected onIdentityClick(): void {
    this.focusFirstIdentityField.emit();
  }

  protected onShowDiagnostics(): void {
    this.showDiagnostics.emit();
  }
}

function summarise(
  errors: number,
  warnings: number,
  infos: number,
): { tone: 'ok' | 'warn' | 'error' | 'muted'; label: string } {
  if (errors === 0 && warnings === 0 && infos === 0) {
    return { tone: 'ok', label: 'Valid' };
  }
  const parts: string[] = [];
  if (errors > 0) parts.push(`${errors} error${errors === 1 ? '' : 's'}`);
  if (warnings > 0) parts.push(`${warnings} warning${warnings === 1 ? '' : 's'}`);
  if (infos > 0) parts.push(`${infos} info`);
  const tone = errors > 0 ? 'error' : warnings > 0 ? 'warn' : 'muted';
  return { tone, label: parts.join(' · ') };
}
