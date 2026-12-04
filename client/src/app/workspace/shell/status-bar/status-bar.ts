import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SbbTransparentButton } from '@sbb-esta/lyne-angular/button';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbSelect } from '@sbb-esta/lyne-angular/select';
import { SbbOption } from '@sbb-esta/lyne-angular/option';
import { SbbLoadingIndicator } from '@sbb-esta/lyne-angular/loading-indicator';
import {
  EditorModeService,
  FixtureStore,
  FixtureValidator,
  LintRunner,
  WorkspaceStore,
} from '../../data-access';

interface DiagnosticRow {
  readonly id: string;
  readonly severity: 'error' | 'warning' | 'info';
  readonly source: string;
  readonly message: string;
  readonly position: string;
  readonly hint?: string;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-status-bar',
  templateUrl: './status-bar.html',
  styleUrl: './status-bar.scss',
  imports: [
    FormsModule,
    SbbTransparentButton,
    SbbFormField,
    SbbSelect,
    SbbOption,
    SbbLoadingIndicator,
  ],
  host: { '(document:keydown)': 'onKeydown($event)' },
})
export class StatusBar {
  readonly #lint = inject(LintRunner);
  readonly #store = inject(WorkspaceStore);
  readonly #fixture = inject(FixtureStore);
  readonly #validator = inject(FixtureValidator);
  readonly #mode = inject(EditorModeService);
  readonly #element = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly focusedRow = signal<string | null>(null);
  protected readonly open = signal(false);
  protected readonly filter = signal('all');
  protected readonly spinner = signal(false);
  protected readonly announcement = signal('');
  protected readonly fixtureMode = computed(() => this.#mode.mode() === 'fixture');
  protected readonly scope = computed(() => (this.fixtureMode() ? 'Fixture checks' : 'SFERA lint'));
  // Fixture is editable immediately, even before a SFERA journey is projected.
  protected readonly hasContent = computed(() => this.fixtureMode() || this.#store.hasJourney());
  protected readonly producer = computed(() => (this.fixtureMode() ? this.#validator : this.#lint));
  protected readonly state = computed(() => this.producer().state());
  protected readonly previous = computed(
    () => this.state() !== 'complete' && this.producer().lastRunAt() !== null,
  );
  protected readonly rows = computed<readonly DiagnosticRow[]>(() => {
    const rows: DiagnosticRow[] = this.fixtureMode()
      ? this.#validator.diagnostics().map((item) => ({
          id: JSON.stringify(['fixture', item.code, item.target, item.message]),
          severity: item.severity,
          source: `Fixture · ${item.code}`,
          message: item.message,
          position: item.target ? `Target: ${item.target}` : '',
        }))
      : this.#lint.diagnostics().map((item) => ({
          id: JSON.stringify(['lint', item.ruleId, item.location, item.message]),
          severity: item.severity,
          source: `SFERA · ${item.ruleId} · ${item.location.document} · ${item.location.identifier}`,
          message: item.message,
          hint: item.hint,
          position: [
            item.location.line !== undefined ? `Generated document line ${item.location.line}` : '',
            item.location.path,
          ]
            .filter(Boolean)
            .join(' · '),
        }));
    const rank = { error: 0, warning: 1, info: 2 };
    const occurrences = new Map<string, number>();
    return rows
      .sort((a, b) => rank[a.severity] - rank[b.severity])
      .map((row) => {
        const occurrence = occurrences.get(row.id) ?? 0;
        occurrences.set(row.id, occurrence + 1);
        return { ...row, id: `${row.id}:${occurrence}` };
      });
  });
  protected readonly visible = computed(() =>
    this.rows().filter((row) => this.filter() === 'all' || row.severity === this.filter()),
  );
  protected readonly totals = computed(() => {
    const rows = this.rows();
    return [
      ['error', 'error', 'errors'],
      ['warning', 'warning', 'warnings'],
      ['info', 'information item', 'information items'],
    ]
      .map(([severity, singular, plural]) => {
        const count = rows.filter((row) => row.severity === severity).length;
        return count ? `${count} ${count === 1 ? singular : plural}` : '';
      })
      .filter(Boolean)
      .join(' · ');
  });
  protected readonly summary = computed(() => {
    if (!this.hasContent()) return 'No journey loaded';
    if (this.state() === 'failed') return 'Check failed';
    if (this.state() === 'checking')
      return this.previous() ? 'Checking… Previous results shown' : 'Checking…';
    return this.totals() || 'No diagnostics';
  });
  protected readonly noMatches = computed(
    () =>
      ({ error: 'No errors.', warning: 'No warnings.', info: 'No information items.' })[
        this.filter()
      ] ?? '',
  );

  constructor() {
    effect(() => {
      const focused = this.focusedRow();
      if (focused && !this.visible().some((row) => row.id === focused)) {
        setTimeout(() => {
          const host = this.#element.nativeElement;
          if (host.ownerDocument.activeElement === host.ownerDocument.body && this.open()) {
            host.querySelector<HTMLElement>('#diagnostics-heading')?.focus();
          }
        });
      }
    });
    let loading: ReturnType<typeof setTimeout>;
    let announce: ReturnType<typeof setTimeout>;
    effect((cleanup) => {
      const running = this.hasContent() && this.state() === 'checking';
      this.spinner.set(false);
      if (running) loading = setTimeout(() => this.spinner.set(true), 300);
      cleanup(() => clearTimeout(loading));
    });
    effect((cleanup) => {
      const state = this.state();
      const summary = this.summary();
      if (this.hasContent() && state !== 'checking') {
        announce = setTimeout(
          () =>
            this.announcement.set(
              state === 'failed' ? 'Check failed.' : `Check complete. ${summary}.`,
            ),
          300,
        );
      }
      cleanup(() => clearTimeout(announce));
    });
    effect(() => {
      this.#fixture.session();
      this.#store.session();
      this.filter.set('all');
    });
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(loading);
      clearTimeout(announce);
    });
  }

  protected toggle(): void {
    this.open.update((value) => !value);
  }
  protected close(): void {
    this.open.set(false);
    this.#element.nativeElement.querySelector<HTMLElement>('#diagnostics-disclosure')?.focus();
  }
  protected retry(): void {
    void this.producer().runNow();
  }
  protected setFilter(value: unknown): void {
    if (typeof value === 'string') this.filter.set(value);
  }
  protected onKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented) return;
    const path = event.composedPath();
    if (
      path.some(
        (node) =>
          node instanceof Element &&
          (node.matches('dialog, [role="dialog"], [aria-modal="true"]') ||
            (node.localName === 'sbb-select' && 'isOpen' in node && node.isOpen)),
      )
    )
      return;
    const inside = path.includes(this.#element.nativeElement);
    if (event.key === 'Escape' && inside && this.open()) {
      event.preventDefault();
      this.close();
      return;
    }
    if (event.key !== 'F8' || !this.visible().length || !this.hasContent()) return;
    // Only the workspace containing this dock owns the shortcut.
    if (!path.includes(this.#element.nativeElement.parentElement!)) return;
    event.preventDefault();
    const items = [...this.#element.nativeElement.querySelectorAll<HTMLElement>('li')];
    const current = items.findIndex((item) => path.includes(item));
    const length = this.visible().length;
    const next =
      current < 0
        ? event.shiftKey
          ? length - 1
          : 0
        : (current + (event.shiftKey ? -1 : 1) + length) % length;
    this.open.set(true);
    setTimeout(() => {
      const item = this.#element.nativeElement.querySelectorAll<HTMLElement>('li')[next];
      item?.focus();
      item?.scrollIntoView({ block: 'nearest' });
    });
  }
}
