// PROTOTYPE, throw me away. The fields of the edit sidebar. Every variant uses them, and each
// decides when a change commits: on Save, on every change, or after a review of the files.
import { Component, computed, effect, input, output, signal } from '@angular/core';
import { SbbAutocomplete } from '@sbb-esta/lyne-angular/autocomplete';
import { SbbChipGroup } from '@sbb-esta/lyne-angular/chip';
import { SbbError, SbbFormField, SbbHint } from '@sbb-esta/lyne-angular/form-field';
import { SbbOption } from '@sbb-esta/lyne-angular/option';
import { SbbRadioButton } from '@sbb-esta/lyne-angular/radio-button';
import { SbbRadioButtonGroup } from '@sbb-esta/lyne-angular/radio-button-group';
import type { JourneyRow } from '../../domain';
import { SIGNAL_FUNCTIONS, STOP_SKIP_PASS, type RowPatch } from './prototype-journey';
import { sampleKilometre, sampleLocationAt } from './prototype-sample-journey';

type Field = 'name' | 'abbreviation' | 'countryCode' | 'primaryLocationCode' | 'location' | 'signalName';

@Component({
  imports: [
    SbbAutocomplete,
    SbbChipGroup,
    SbbError,
    SbbFormField,
    SbbHint,
    SbbOption,
    SbbRadioButton,
    SbbRadioButtonGroup,
  ],
  selector: 'app-prototype-row-form',
  styles: `
    :host { display: flex; flex-direction: column; gap: 1rem; }
    .readonly { margin: 0; font-size: 0.875rem; color: var(--sbb-color-4); }
    .readonly code { color: var(--sbb-color-3); }
    .pair { display: grid; grid-template-columns: 6rem 1fr; gap: 0.75rem; align-items: start; }
    .shared { margin: 0; font-size: 0.875rem; color: var(--sbb-color-4); }
    sbb-form-field { width: 100%; }
  `,
  template: `
    @let r = row();
    @if (r.kind === 'servicePoint') {
      <p class="readonly">TP_ID <code>{{ r.timingPointId }}</code> (not editable)</p>
      <sbb-form-field size="s">
        <label>Name</label>
        <input [value]="r.name ?? ''" (input)="text('name', $event)" />
      </sbb-form-field>
      <sbb-form-field size="s">
        <label>Abbreviation</label>
        <input [value]="r.abbreviation ?? ''" (input)="text('abbreviation', $event)" />
      </sbb-form-field>
      <div class="pair">
        <sbb-form-field size="s">
          <label>Country</label>
          <input [value]="r.countryCode ?? ''" (input)="text('countryCode', $event)" />
        </sbb-form-field>
        <sbb-form-field size="s">
          <label>Primary location code</label>
          <input [value]="r.primaryLocationCode ?? ''" (input)="text('primaryLocationCode', $event)" />
          @if (error()) {
            <sbb-error>{{ error() }}</sbb-error>
          }
        </sbb-form-field>
      </div>
      @if (sharedWith().length > 0) {
        <p class="shared">
          Name, abbreviation and location code also change for:
          {{ sharedWith().join(', ') }}.
        </p>
      }
      <sbb-radio-button-group
        orientation="horizontal"
        size="s"
        [value]="r.stopSkipPass ?? null"
        (change)="choose('stopSkipPass', $event)"
        aria-label="Stop, skip or pass"
      >
        @for (option of stopSkipPass; track option.value) {
          <sbb-radio-button [value]="option.value">{{ option.label }}</sbb-radio-button>
        }
      </sbb-radio-button-group>
    } @else {
      <sbb-form-field size="s">
        <label>Signal name</label>
        <input [value]="r.signalName ?? ''" (input)="text('signalName', $event)" />
      </sbb-form-field>
      <sbb-form-field size="s">
        <label>Functions</label>
        <sbb-chip-group [value]="[...draftFunctions()]" (change)="chips($event)">
          <input
            #fnInput
            placeholder="Add a function"
            (input)="functionQuery.set(fnInput.value)"
          />
        </sbb-chip-group>
        <sbb-autocomplete>
          @for (fn of availableFunctions(); track fn) {
            <sbb-option [value]="fn">{{ fn }}</sbb-option>
          }
        </sbb-autocomplete>
      </sbb-form-field>
    }
    <sbb-form-field size="s">
      <label>Kilometre</label>
      <input type="number" step="0.001" [value]="kilometre()?.toFixed(3) ?? ''" (change)="kilometreChanged($event)" />
      <sbb-hint>Applies on Enter or when you leave the field. A drag recomputes it later.</sbb-hint>
    </sbb-form-field>
  `,
})
export class PrototypeRowForm {
  readonly row = input.required<JourneyRow>();
  /** PROTOTYPE: the kilometre comes from sample data until the follow-up issue models it. */
  protected readonly kilometre = computed(() => {
    const row = this.row();
    return sampleKilometre(row.segmentProfileId, row.location);
  });
  readonly sharedWith = input<readonly string[]>([]);
  readonly error = input<string | undefined>();
  /** The whole draft so far, as a patch against the row. Empty when nothing changed. */
  readonly draftChange = output<RowPatch>();
  /** The one field that just changed, for edits that apply on every change. */
  readonly fieldChange = output<{ field: string; value: unknown; same: boolean }>();

  protected readonly stopSkipPass = STOP_SKIP_PASS;
  private readonly draft = signal<Record<string, unknown>>({});

  protected readonly draftFunctions = computed<readonly string[]>(() => {
    const row = this.row();
    const fromDraft = this.draft()['functions'] as readonly string[] | undefined;
    return fromDraft ?? (row.kind === 'signal' ? row.functions : []);
  });
  protected readonly functionQuery = signal('');
  protected readonly availableFunctions = computed(() =>
    SIGNAL_FUNCTIONS.filter(
      (fn) =>
        !this.draftFunctions().includes(fn) &&
        fn.toLowerCase().includes(this.functionQuery().trim().toLowerCase()),
    ),
  );

  constructor() {
    // A new row, or the same row after a commit, starts a fresh draft.
    effect(() => {
      this.row();
      this.draft.set({});
    });
  }

  protected text(field: Field, event: Event): void {
    this.set(field, (event.target as HTMLInputElement).value);
  }

  protected number(field: Field, event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    if (Number.isFinite(value)) {
      this.set(field, value);
    }
  }

  protected kilometreChanged(event: Event): void {
    const km = Number((event.target as HTMLInputElement).value);
    const row = this.row();
    const location = Number.isFinite(km) ? sampleLocationAt(row.segmentProfileId, row.location, km) : undefined;
    if (location !== undefined) {
      this.set('location', location);
    }
  }

  protected choose(field: 'stopSkipPass', event: Event): void {
    this.set(field, (event.target as HTMLInputElement).value);
  }

  protected chips(event: Event): void {
    const value = (event.currentTarget as unknown as { value: (string | null)[] }).value;
    if (!Array.isArray(value)) {
      return;
    }
    const functions = value.filter((fn): fn is string => !!fn && SIGNAL_FUNCTIONS.includes(fn as never));
    this.set('functions', functions);
  }

  private set(field: string, value: unknown): void {
    const row = this.row() as unknown as Record<string, unknown>;
    const next = { ...this.draft() };
    const same = Array.isArray(value)
      ? JSON.stringify(value) === JSON.stringify(row[field])
      : value === (row[field] ?? (typeof value === 'string' ? '' : undefined));
    if (same) {
      delete next[field];
    } else {
      next[field] = value;
    }
    this.draft.set(next);
    this.draftChange.emit(next as RowPatch);
    this.fieldChange.emit({ field, value, same });
  }
}
