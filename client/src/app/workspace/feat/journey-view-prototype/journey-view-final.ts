// PROTOTYPE, throw me away.
// Final candidate for step 2 of #41, distilled from variants A, B and C (commit a37f647).
// A list of milk cards with a drag handle for later, a milk sidebar from the right that opens on
// click and closes, edits that apply on every change, and a search that jumps to the card and
// highlights it.
import { Component, computed, ElementRef, inject, signal } from '@angular/core';
import { SbbAutocomplete } from '@sbb-esta/lyne-angular/autocomplete';
import { SbbCard, SbbCardButton } from '@sbb-esta/lyne-angular/card';
import { SbbChipLabel } from '@sbb-esta/lyne-angular/chip-label';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbOption, SbbOptionHint } from '@sbb-esta/lyne-angular/option';
import {
  SbbSidebar,
  SbbSidebarCloseButton,
  SbbSidebarContainer,
  SbbSidebarContent,
  SbbSidebarTitle,
} from '@sbb-esta/lyne-angular/sidebar';
import { SbbTitle } from '@sbb-esta/lyne-angular/title';
import type { JourneyRow } from '../../domain';
import {
  matchesSearch,
  PrototypeJourney,
  rowLabel,
  stopSkipPassLabel,
  type RowPatch,
} from './prototype-journey';
import { PrototypeRowForm } from './prototype-row-form';

const CODE_FIELDS = ['countryCode', 'primaryLocationCode'];

@Component({
  imports: [
    PrototypeRowForm,
    SbbAutocomplete,
    SbbCard,
    SbbCardButton,
    SbbChipLabel,
    SbbFormField,
    SbbOption,
    SbbOptionHint,
    SbbSidebar,
    SbbSidebarCloseButton,
    SbbSidebarContainer,
    SbbSidebarContent,
    SbbSidebarTitle,
    SbbTitle,
  ],
  selector: 'app-journey-view-final',
  styles: `
    :host { display: block; }
    .toolbar { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 1rem; margin-bottom: 1rem; }
    .search { flex: 0 1 30rem; }
    .count { margin: 0; font-size: 0.875rem; color: var(--sbb-color-4); }
    .frame { position: relative; height: calc(100vh - 16rem); min-height: 32rem; background: var(--sbb-background-color-1); border-radius: var(--sbb-border-radius-4x, 1rem); overflow: hidden; }
    sbb-sidebar-content { padding: 1rem 1rem 2rem; }
    sbb-sidebar { width: 26rem; }
    .card-list { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0.25rem; list-style: none; }
    sbb-card { cursor: pointer; transition: box-shadow 0.15s, background-color 0.15s; }
    sbb-card.signal { margin-inline-start: 2.5rem; }
    sbb-card.selected { box-shadow: 0 0 0 2px var(--sbb-color-charcoal, #212121); }
    sbb-card.found { box-shadow: 0 0 0 3px var(--sbb-color-red, #eb0000); animation: found 1.2s ease-out 2; }
    @keyframes found {
      0% { background-color: color-mix(in srgb, var(--sbb-color-red, #eb0000) 22%, transparent); }
      100% { background-color: transparent; }
    }
    .row { display: flex; align-items: center; gap: 1rem; }
    .signal .row { gap: 0.75rem; }
    .handle {
      flex: none; width: 0.75rem; height: 1.25rem; cursor: grab; opacity: 0.6;
      background-image: radial-gradient(circle, currentColor 1.5px, transparent 1.6px);
      background-size: 6px 6px;
    }
    .marker { flex: none; width: 0.875rem; height: 0.875rem; border-radius: 50%; border: 3px solid var(--sbb-color-3); }
    .marker.Stopping_Point { background: var(--sbb-color-3); }
    .marker.Skipped_Stopping_Point { border-style: dashed; }
    .signal .marker { width: 0.75rem; height: 0.25rem; border: 0; border-radius: 0; background: var(--sbb-color-4); }
    .title { flex: 1 1 auto; min-width: 0; display: flex; align-items: baseline; gap: 0.75rem; }
    .title sbb-title { margin: 0; }
    .abbreviation { color: var(--sbb-color-4); font-size: 0.875rem; }
    .signal .name { font-size: 0.9375rem; }
    .signal .name.empty { color: var(--sbb-color-4); font-style: italic; }
    .chips { display: flex; flex-wrap: wrap; justify-content: end; gap: 0.375rem; }
    .location { flex: none; width: 7rem; text-align: end; font-variant-numeric: tabular-nums; }
    .readonly-note { margin: 1rem 0 0; min-height: 1.25rem; font-size: 0.875rem; color: var(--sbb-color-4); }
  `,
  template: `
    <div class="toolbar">
      <sbb-form-field class="search" size="s">
        <label>Search Service Points and Signals</label>
        <input
          #search
          placeholder="Name, abbreviation, location code, TP_ID or Signal name"
          (input)="query.set(search.value)"
        />
        <sbb-autocomplete>
          @for (row of matches(); track row.key) {
            <sbb-option [value]="label(row)" (optionSelected)="jumpTo(row)">
              {{ label(row) }}
              <sbb-option-hint>
                {{ row.kind === 'servicePoint' ? 'Service Point' : 'Signal' }} · {{ row.location.toLocaleString('de-CH') }} m
              </sbb-option-hint>
            </sbb-option>
          }
        </sbb-autocomplete>
      </sbb-form-field>
      <p class="count">{{ servicePointCount() }} Service Points · {{ signalCount() }} Signals</p>
    </div>

    <div class="frame">
      <sbb-sidebar-container>
        <sbb-sidebar-content>
          <ol class="card-list" aria-label="Journey view">
            @for (row of journey.rows(); track row.key) {
              <li>
                <sbb-card
                  color="milk"
                  [id]="'card-' + row.key"
                  [class.signal]="row.kind === 'signal'"
                  [class.selected]="row.key === journey.selectedKey()"
                  [class.found]="row.key === foundKey()"
                  (click)="select(row)"
                >
                  <sbb-card-button>Edit {{ label(row) }}</sbb-card-button>
                  <div class="row">
                    <span class="handle" title="Drag to move (later step)" aria-hidden="true"></span>
                    <span
                      class="marker"
                      [class]="row.kind === 'servicePoint' ? (row.stopSkipPass ?? '') : ''"
                      aria-hidden="true"
                    ></span>
                    @if (row.kind === 'servicePoint') {
                      <span class="title">
                        <sbb-title level="5" visualLevel="5">{{ label(row) }}</sbb-title>
                        <span class="abbreviation">{{ row.abbreviation }}</span>
                      </span>
                      <span class="chips">
                        <sbb-chip-label size="xxs" color="white">{{ stopLabel(row.stopSkipPass) }}</sbb-chip-label>
                      </span>
                    } @else {
                      <span class="title">
                        <span class="name" [class.empty]="!row.signalName">{{ label(row) }}</span>
                      </span>
                      <span class="chips">
                        <sbb-chip-label size="xxs" color="granite">Signal</sbb-chip-label>
                        @for (fn of row.functions; track fn) {
                          <sbb-chip-label size="xxs" color="white">{{ fn }}</sbb-chip-label>
                        }
                      </span>
                    }
                    <span class="location">{{ row.location.toLocaleString('de-CH') }} m</span>
                  </div>
                </sbb-card>
              </li>
            }
          </ol>
        </sbb-sidebar-content>

        <sbb-sidebar
          position="end"
          mode="side"
          color="milk"
          [opened]="!!journey.selected()"
          (openedChange)="!$event && close()"
        >
          <sbb-sidebar-title>{{ title() }}</sbb-sidebar-title>
          <sbb-sidebar-close-button />
          @if (journey.selected(); as row) {
            <app-prototype-row-form
              [row]="row"
              [error]="error()"
              [sharedWith]="sharedWith()"
              (fieldChange)="commit(row, $event)"
            />
            <p class="readonly-note" aria-live="polite">{{ status() }}</p>
          }
        </sbb-sidebar>
      </sbb-sidebar-container>
    </div>
  `,
})
export class JourneyViewFinal {
  protected readonly journey = inject(PrototypeJourney);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly query = signal('');
  protected readonly foundKey = signal<string | undefined>(undefined);
  protected readonly error = signal<string | undefined>(undefined);
  private static readonly HINT = 'Changes apply as you type. Location applies on Enter or when you leave the field.';
  protected readonly status = signal(JourneyViewFinal.HINT);

  protected readonly matches = computed(() =>
    this.query().trim() ? this.journey.rows().filter((row) => matchesSearch(row, this.query())).slice(0, 12) : [],
  );
  protected readonly servicePointCount = computed(() => this.journey.rows().filter((row) => row.kind === 'servicePoint').length);
  protected readonly signalCount = computed(() => this.journey.rows().length - this.servicePointCount());
  protected readonly title = computed(() => {
    const row = this.journey.selected();
    return row ? `${row.kind === 'servicePoint' ? 'Service Point' : 'Signal'}: ${rowLabel(row)}` : '';
  });
  protected readonly sharedWith = computed(() => {
    const row = this.journey.selected();
    return row?.kind === 'servicePoint' ? this.journey.sharingLocation(row).map((other) => other.timingPointId) : [];
  });

  protected readonly label = rowLabel;
  protected readonly stopLabel = stopSkipPassLabel;

  protected select(row: JourneyRow): void {
    if (row.key !== this.journey.selectedKey()) {
      this.error.set(undefined);
      this.status.set(JourneyViewFinal.HINT);
      this.foundKey.set(undefined);
    }
    this.journey.selectedKey.set(row.key);
  }

  protected jumpTo(row: JourneyRow): void {
    this.select(row);
    this.foundKey.set(row.key);
    setTimeout(() =>
      this.host.nativeElement
        .querySelector(`[id="card-${row.key}"]`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
    );
  }

  /**
   * Applies one field at a time. A refused location code keeps its message until the code field
   * changes again, and never blocks the other fields.
   */
  protected commit(row: JourneyRow, change: { field: string; value: unknown; same: boolean }): void {
    const isCode = CODE_FIELDS.includes(change.field);
    if (change.same) {
      if (isCode) {
        this.error.set(undefined);
      }
      return;
    }
    const patch = { [change.field]: change.value } as RowPatch;
    const files = this.journey.filesTouched(row, patch);
    const refusal = this.journey.apply(row.key, patch);
    if (isCode) {
      this.error.set(refusal);
    }
    if (!refusal) {
      this.status.set(`Applied to ${files.join(', ')}.`);
    }
  }

  protected close(): void {
    this.error.set(undefined);
    this.foundKey.set(undefined);
    this.journey.selectedKey.set(undefined);
  }
}
