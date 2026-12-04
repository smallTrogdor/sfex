// PROTOTYPE, throw me away.
// Variant A: the Lyne table with a docked sidebar. Search jumps to a row through an
// autocomplete. An edit commits on Save, and Cancel drops the draft.
import { Component, computed, ElementRef, inject, signal } from '@angular/core';
import { SbbAutocomplete } from '@sbb-esta/lyne-angular/autocomplete';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbOption, SbbOptionHint } from '@sbb-esta/lyne-angular/option';
import {
  SbbSidebar,
  SbbSidebarCloseButton,
  SbbSidebarContainer,
  SbbSidebarContent,
  SbbSidebarTitle,
} from '@sbb-esta/lyne-angular/sidebar';
import { SbbTableWrapper } from '@sbb-esta/lyne-angular/table';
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
    SbbTableWrapper,
  ],
  selector: 'app-variant-a-table',
  styles: `
    :host { display: block; }
    .frame { position: relative; height: calc(100vh - 16rem); min-height: 32rem; border: 1px solid var(--sbb-border-color-4); }
    sbb-sidebar { width: 24rem; }
    sbb-sidebar-content { padding: 1rem; }
    .search { max-width: 28rem; margin-bottom: 1rem; }
    table { width: 100%; }
    thead th { position: sticky; top: 0; z-index: 1; background: var(--sbb-background-color-1); }
    tbody tr { cursor: pointer; }
    tbody tr:focus-visible { outline: 2px solid var(--sbb-color-primary); outline-offset: -2px; }
    tr.selected td { background: var(--sbb-background-color-3); font-weight: 700; }
    tr.signal td { color: var(--sbb-color-4); }
    .kind { width: 7rem; }
    .num { text-align: end; font-variant-numeric: tabular-nums; }
    .actions { display: flex; gap: 0.75rem; margin-top: 1.5rem; }
    .files { font-size: 0.875rem; color: var(--sbb-color-4); margin: 0.75rem 0 0; }
  `,
  template: `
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
                  {{ row.kind === 'servicePoint' ? 'Service Point' : 'Signal' }} · {{ row.location }} m
                </sbb-option-hint>
              </sbb-option>
            }
          </sbb-autocomplete>
        </sbb-form-field>
    <div class="frame">
    <sbb-sidebar-container>
      <sbb-sidebar-content>
        <sbb-table-wrapper>
          <table class="sbb-table sbb-table--striped">
            <caption class="sbb-screen-reader-only">Service Points and Signals in journey order</caption>
            <thead>
              <tr>
                <th class="kind" scope="col">Type</th>
                <th scope="col">Name</th>
                <th scope="col">Abbreviation</th>
                <th scope="col">Stop, skip or pass</th>
                <th scope="col">Functions</th>
                <th class="num" scope="col">Location (m)</th>
              </tr>
            </thead>
            <tbody>
              @for (row of journey.rows(); track row.key) {
                <tr
                  [id]="'row-a-' + row.key"
                  tabindex="0"
                  [class.selected]="row.key === journey.selectedKey()"
                  [class.signal]="row.kind === 'signal'"
                  (click)="select(row)"
                  (keydown.enter)="select(row)"
                >
                  @if (row.kind === 'servicePoint') {
                    <td class="kind">Service Point</td>
                    <td>{{ row.name }}</td>
                    <td>{{ row.abbreviation }}</td>
                    <td>{{ stopLabel(row.stopSkipPass) }}</td>
                    <td></td>
                  } @else {
                    <td class="kind">Signal</td>
                    <td>{{ row.signalName }}</td>
                    <td></td>
                    <td></td>
                    <td>{{ row.functions.join(', ') }}</td>
                  }
                  <td class="num">{{ row.location.toLocaleString('de-CH') }}</td>
                </tr>
              }
            </tbody>
          </table>
        </sbb-table-wrapper>
      </sbb-sidebar-content>

      <sbb-sidebar
        position="end"
        mode="side"
        color="milk"
        [opened]="!!journey.selected()"
        (openedChange)="!$event && close()"
      >
        <sbb-sidebar-title>{{ selectedTitle() }}</sbb-sidebar-title>
        <sbb-sidebar-close-button />
        @if (journey.selected(); as row) {
          @for (formKey of [row.key + '#' + resets()]; track formKey) {
            <app-prototype-row-form
              [row]="row"
              [error]="error()"
              [sharedWith]="sharedWith()"
              (draftChange)="draft.set($event); error.set(undefined)"
            />
          }
          @if (touchedFiles().length > 0) {
            <p class="files">Save changes {{ touchedFiles().join(', ') }}.</p>
          }
          <div class="actions">
            <sbb-button size="s" [disabled]="!dirty()" (click)="save()">Save</sbb-button>
            <sbb-secondary-button size="s" [disabled]="!dirty()" (click)="cancel()">
              Cancel
            </sbb-secondary-button>
          </div>
        }
      </sbb-sidebar>
    </sbb-sidebar-container>
    </div>
  `,
})
export class VariantATable {
  protected readonly journey = inject(PrototypeJourney);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly query = signal('');
  protected readonly draft = signal<RowPatch>({});
  protected readonly error = signal<string | undefined>(undefined);
  protected readonly resets = signal(0);

  protected readonly matches = computed(() =>
    this.query().trim() ? this.journey.rows().filter((row) => matchesSearch(row, this.query())).slice(0, 12) : [],
  );
  protected readonly dirty = computed(() => Object.keys(this.draft()).length > 0);
  protected readonly selectedTitle = computed(() => {
    const row = this.journey.selected();
    return row ? `${row.kind === 'servicePoint' ? 'Service Point' : 'Signal'}: ${rowLabel(row)}` : '';
  });
  protected readonly sharedWith = computed(() => {
    const row = this.journey.selected();
    return row?.kind === 'servicePoint' ? this.journey.sharingLocation(row).map((other) => other.timingPointId) : [];
  });
  protected readonly touchedFiles = computed(() => {
    const row = this.journey.selected();
    return row ? this.journey.filesTouched(row, this.draft()) : [];
  });

  protected readonly label = rowLabel;
  protected readonly stopLabel = stopSkipPassLabel;

  protected select(row: JourneyRow): void {
    if (row.key !== this.journey.selectedKey()) {
      this.draft.set({});
      this.error.set(undefined);
    }
    this.journey.selectedKey.set(row.key);
  }

  protected jumpTo(row: JourneyRow): void {
    this.select(row);
    queueMicrotask(() =>
      this.host.nativeElement
        .querySelector(`[id="row-a-${row.key}"]`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
    );
  }

  protected save(): void {
    const row = this.journey.selected();
    if (!row) {
      return;
    }
    const refusal = this.journey.apply(row.key, this.draft());
    if (refusal) {
      this.error.set(refusal);
      return;
    }
    this.draft.set({});
  }

  protected cancel(): void {
    this.draft.set({});
    this.error.set(undefined);
    this.resets.update((n) => n + 1);
  }

  protected close(): void {
    this.cancel();
    this.journey.selectedKey.set(undefined);
  }
}
