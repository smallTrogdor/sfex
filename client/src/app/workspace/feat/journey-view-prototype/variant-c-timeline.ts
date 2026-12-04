// PROTOTYPE, throw me away.
// Variant C: a vertical timeline. Service Points are stations on the line and Signals are small
// marks beside it. The sidebar slides over the timeline. Search is a dialog opened with / or
// Ctrl+K. Save first lists the files and Service Points the edit changes, then applies it.
import { Component, computed, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { SbbButton, SbbSecondaryButton, SbbTransparentButton } from '@sbb-esta/lyne-angular/button';
import {
  SbbDialog,
  SbbDialogCloseButton,
  SbbDialogContent,
  SbbDialogTitle,
} from '@sbb-esta/lyne-angular/dialog';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import {
  SbbSidebar,
  SbbSidebarCloseButton,
  SbbSidebarContainer,
  SbbSidebarContent,
  SbbSidebarTitle,
} from '@sbb-esta/lyne-angular/sidebar';
import type { JourneyRow } from '../../domain';
import {
  matchesSearch,
  PrototypeJourney,
  rowLabel,
  stopSkipPassLabel,
  type RowPatch,
} from './prototype-journey';
import { PrototypeRowForm } from './prototype-row-form';

@Component({
  imports: [
    PrototypeRowForm,
    SbbButton,
    SbbDialog,
    SbbDialogCloseButton,
    SbbDialogContent,
    SbbDialogTitle,
    SbbFormField,
    SbbSecondaryButton,
    SbbSidebar,
    SbbSidebarCloseButton,
    SbbSidebarContainer,
    SbbSidebarContent,
    SbbSidebarTitle,
    SbbTransparentButton,
  ],
  selector: 'app-variant-c-timeline',
  styles: `
    :host { display: block; }
    .frame { position: relative; height: calc(100vh - 18rem); min-height: 32rem; }
    sbb-sidebar { width: 26rem; }
    sbb-sidebar-content { padding: 1rem 0; }
    .bar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
    .bar kbd { font: inherit; font-size: 0.75rem; border: 1px solid var(--sbb-border-color-4); padding: 0 0.25rem; border-radius: 0.25rem; }
    .line { list-style: none; margin: 0; padding: 0; position: relative; }
    .line::before {
      content: ''; position: absolute; top: 0; bottom: 0; left: 7.25rem; width: 4px;
      background: var(--sbb-color-3); border-radius: 2px;
    }
    .stop {
      all: unset; box-sizing: border-box; cursor: pointer; position: relative;
      display: grid; grid-template-columns: 6rem 2.5rem 1fr; align-items: center; width: 100%;
      padding: 0.25rem 0;
    }
    .stop:focus-visible { outline: 2px solid var(--sbb-color-primary); }
    .stop.selected .name { text-decoration: underline; text-decoration-thickness: 2px; }
    .km { text-align: end; font-variant-numeric: tabular-nums; color: var(--sbb-color-4); font-size: 0.875rem; padding-inline-end: 0.5rem; }
    .sp .marker {
      width: 1.25rem; height: 1.25rem; border-radius: 50%; justify-self: center;
      background: var(--sbb-background-color-1); border: 4px solid var(--sbb-color-3); z-index: 1;
    }
    .sp.Stopping_Point .marker { background: var(--sbb-color-3); }
    .sp.Skipped_Stopping_Point .marker { border-style: dashed; }
    .sp .name { font-size: 1.125rem; font-weight: 700; padding: 0.5rem 0; }
    .sp .name small { font-weight: 400; color: var(--sbb-color-4); margin-inline-start: 0.5rem; }
    .sig { padding: 0; }
    .sig .marker { width: 0.75rem; height: 0.25rem; background: var(--sbb-color-4); justify-self: end; margin-inline-end: 0.125rem; z-index: 1; }
    .sig .name { font-size: 0.8125rem; color: var(--sbb-color-4); padding-inline-start: 0.5rem; }
    .gap { height: 0.75rem; }
    .gap.long { height: 2rem; }
    .review { margin-top: 1.5rem; padding: 1rem; background: var(--sbb-background-color-3); }
    .review ul { margin: 0.5rem 0 1rem; padding-inline-start: 1.25rem; }
    .actions { display: flex; gap: 0.75rem; margin-top: 1.5rem; }
    .results { list-style: none; margin: 1rem 0 0; padding: 0; max-height: 50vh; overflow: auto; }
    .results button { all: unset; cursor: pointer; display: flex; justify-content: space-between; width: 100%; box-sizing: border-box; padding: 0.5rem; }
    .results button:hover, .results button.active { background: var(--sbb-background-color-3); }
    .results small { color: var(--sbb-color-4); }
  `,
  template: `
    <div class="bar">
      <span>{{ servicePointCount() }} Service Points · {{ signalCount() }} Signals</span>
      <sbb-transparent-button size="s" iconName="magnifying-glass-small" (click)="openSearch()">
        Search <kbd>/</kbd>
      </sbb-transparent-button>
    </div>

    <div class="frame">
    <sbb-sidebar-container>
      <sbb-sidebar-content>
        <ol class="line" aria-label="Journey view">
          @for (row of journey.rows(); track row.key; let i = $index) {
            @if (gapBefore(i); as gap) {
              <li class="gap" [class.long]="gap === 'long'" aria-hidden="true"></li>
            }
            <li>
              <button
                type="button"
                [id]="'row-c-' + row.key"
                class="stop"
                [class.sp]="row.kind === 'servicePoint'"
                [class.sig]="row.kind === 'signal'"
                [class]="row.kind === 'servicePoint' ? (row.stopSkipPass ?? '') : ''"
                [class.selected]="row.key === journey.selectedKey()"
                (click)="select(row)"
              >
                <span class="km">{{ (row.location / 1000).toFixed(3) }}</span>
                <span class="marker" aria-hidden="true"></span>
                @if (row.kind === 'servicePoint') {
                  <span class="name">
                    {{ label(row) }}<small>{{ row.abbreviation }} · {{ stopLabel(row.stopSkipPass) }}</small>
                  </span>
                } @else {
                  <span class="name">{{ label(row) }} · {{ row.functions.join(', ') }}</span>
                }
              </button>
            </li>
          }
        </ol>
      </sbb-sidebar-content>

      <sbb-sidebar
        position="end"
        mode="over"
        [opened]="!!journey.selected()"
        (openedChange)="!$event && close()"
      >
        <sbb-sidebar-title>{{ title() }}</sbb-sidebar-title>
        <sbb-sidebar-close-button />
        @if (journey.selected(); as row) {
          @for (formKey of [row.key + '#' + resets()]; track formKey) {
            <app-prototype-row-form
              [row]="row"
              [error]="error()"
              [sharedWith]="sharedWith()"
              (draftChange)="draft.set($event); reviewing.set(false); error.set(undefined)"
            />
          }
          @if (reviewing()) {
            <section class="review" aria-live="polite">
              <strong>This edit changes</strong>
              <ul>
                @for (file of touchedFiles(); track file) {
                  <li>{{ file }}</li>
                }
                @for (other of sharedWith(); track other) {
                  @if (changesLocation()) {
                    <li>Service Point {{ other }}, which shares the TAF_TAP_Location</li>
                  }
                }
              </ul>
              <div class="actions">
                <sbb-button size="s" (click)="apply()">Apply</sbb-button>
                <sbb-secondary-button size="s" (click)="reviewing.set(false)">Back</sbb-secondary-button>
              </div>
            </section>
          } @else {
            <div class="actions">
              <sbb-button size="s" [disabled]="!dirty()" (click)="reviewing.set(true)">Save…</sbb-button>
              <sbb-secondary-button size="s" [disabled]="!dirty()" (click)="discard()">Discard</sbb-secondary-button>
            </div>
          }
        }
      </sbb-sidebar>
    </sbb-sidebar-container>
    </div>

    <sbb-dialog #searchDialog (open)="searchInput.focus()">
      <sbb-dialog-title>Go to a Service Point or Signal</sbb-dialog-title>
      <sbb-dialog-close-button />
      <sbb-dialog-content>
        <sbb-form-field size="s" style="width: 100%">
          <label>Search</label>
          <input
            #searchInput
            placeholder="Name, abbreviation, location code, TP_ID or Signal name"
            [value]="query()"
            (input)="query.set(searchInput.value); active.set(0)"
            (keydown.arrowdown)="move(1, $event)"
            (keydown.arrowup)="move(-1, $event)"
            (keydown.enter)="go(results()[active()])"
          />
        </sbb-form-field>
        <ul class="results">
          @for (row of results(); track row.key; let i = $index) {
            <li>
              <button type="button" [class.active]="i === active()" (click)="go(row)">
                <span>{{ label(row) }}</span>
                <small>{{ row.kind === 'servicePoint' ? 'Service Point' : 'Signal' }} · {{ row.location }} m</small>
              </button>
            </li>
          }
        </ul>
      </sbb-dialog-content>
    </sbb-dialog>
  `,
})
export class VariantCTimeline {
  protected readonly journey = inject(PrototypeJourney);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly searchDialog = viewChild.required(SbbDialog);

  protected readonly draft = signal<RowPatch>({});
  protected readonly error = signal<string | undefined>(undefined);
  protected readonly reviewing = signal(false);
  protected readonly resets = signal(0);
  protected readonly query = signal('');
  protected readonly active = signal(0);

  protected readonly dirty = computed(() => Object.keys(this.draft()).length > 0);
  protected readonly servicePointCount = computed(() => this.journey.rows().filter((row) => row.kind === 'servicePoint').length);
  protected readonly signalCount = computed(() => this.journey.rows().length - this.servicePointCount());
  protected readonly results = computed(() =>
    this.query().trim() ? this.journey.rows().filter((row) => matchesSearch(row, this.query())).slice(0, 10) : [],
  );
  protected readonly title = computed(() => {
    const row = this.journey.selected();
    return row ? `${row.kind === 'servicePoint' ? 'Service Point' : 'Signal'}: ${rowLabel(row)}` : '';
  });
  protected readonly sharedWith = computed(() => {
    const row = this.journey.selected();
    return row?.kind === 'servicePoint' ? this.journey.sharingLocation(row).map((other) => other.timingPointId) : [];
  });
  protected readonly changesLocation = computed(() =>
    ['name', 'abbreviation', 'countryCode', 'primaryLocationCode'].some((field) => field in this.draft()),
  );
  protected readonly touchedFiles = computed(() => {
    const row = this.journey.selected();
    return row ? this.journey.filesTouched(row, this.draft()) : [];
  });

  protected readonly label = rowLabel;
  protected readonly stopLabel = stopSkipPassLabel;

  @HostListener('document:keydown', ['$event'])
  protected onKey(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    const typing = target.closest('input, textarea, [contenteditable]');
    if ((event.key === '/' && !typing) || (event.key === 'k' && (event.ctrlKey || event.metaKey))) {
      event.preventDefault();
      this.openSearch();
    }
  }

  /** A larger gap between rows that are far apart, so the line hints at distance. */
  protected gapBefore(index: number): 'short' | 'long' | undefined {
    const rows = this.journey.rows();
    if (index === 0) {
      return undefined;
    }
    const previous = rows[index - 1];
    const row = rows[index];
    if (row.segmentIndex !== previous.segmentIndex) {
      return 'long';
    }
    const distance = row.location - previous.location;
    return distance > 8000 ? 'long' : distance > 2000 ? 'short' : undefined;
  }

  protected openSearch(): void {
    this.query.set('');
    this.active.set(0);
    this.searchDialog().open();

  }

  protected move(step: number, event: Event): void {
    event.preventDefault();
    const count = this.results().length;
    if (count > 0) {
      this.active.set((this.active() + step + count) % count);
    }
  }

  protected go(row: JourneyRow | undefined): void {
    if (!row) {
      return;
    }
    this.searchDialog().close();
    this.select(row);
    setTimeout(() =>
      this.host.nativeElement
        .querySelector(`[id="row-c-${row.key}"]`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
    );
  }

  protected select(row: JourneyRow): void {
    if (row.key !== this.journey.selectedKey()) {
      this.discard();
    }
    this.journey.selectedKey.set(row.key);
  }

  protected apply(): void {
    const row = this.journey.selected();
    if (!row) {
      return;
    }
    const refusal = this.journey.apply(row.key, this.draft());
    this.reviewing.set(false);
    if (refusal) {
      this.error.set(refusal);
      return;
    }
    this.draft.set({});
  }

  protected discard(): void {
    this.draft.set({});
    this.error.set(undefined);
    this.reviewing.set(false);
    this.resets.update((n) => n + 1);
  }

  protected close(): void {
    this.discard();
    this.journey.selectedKey.set(undefined);
  }
}
