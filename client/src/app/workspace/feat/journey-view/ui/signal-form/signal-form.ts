import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { SbbAutocomplete } from '@sbb-esta/lyne-angular/autocomplete';
import { SbbChipGroup } from '@sbb-esta/lyne-angular/chip';
import { SbbFormField, SbbHint } from '@sbb-esta/lyne-angular/form-field';
import { SbbOption } from '@sbb-esta/lyne-angular/option';
import {
  isLocation,
  positionText,
  SIGNAL_FUNCTIONS,
  type KilometreVariant,
  type Signal,
} from '../../../../domain';

/** The fields of a Signal. Each field emits on every change. */
@Component({
  imports: [SbbAutocomplete, SbbChipGroup, SbbFormField, SbbHint, SbbOption],
  selector: 'app-signal-form',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    sbb-form-field {
      width: 100%;
    }
    .pair {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.75rem;
      align-items: start;
    }
    .note {
      margin: 0;
      font-size: 0.875rem;
      color: var(--sbb-color-4);
    }
  `,
  template: `
    <sbb-form-field size="s">
      <label for="signal-name">Signal name</label>
      <input
        id="signal-name"
        [value]="initial().signalName ?? ''"
        (input)="signalNameChange.emit(value($event))"
      />
    </sbb-form-field>
    <sbb-form-field size="s">
      <label for="signal-functions">Functions</label>
      <sbb-chip-group [value]="[...signal().functions]" (change)="emitFunctions($event)">
        <input
          #functionInput
          id="signal-functions"
          placeholder="Add a function"
          (input)="functionQuery.set(functionInput.value)"
        />
      </sbb-chip-group>
      <sbb-autocomplete>
        @for (value of availableFunctions(); track value) {
          <sbb-option [value]="value">{{ value }}</sbb-option>
        }
      </sbb-autocomplete>
    </sbb-form-field>
    @let pos = position();
    @if (variant() === 'B') {
      <sbb-form-field size="s">
        <label for="signal-km-chips">Kilometre references</label>
        <sbb-chip-group
          [value]="[...kilometreChips()]"
          (change)="setKilometreChips($event)"
          (click)="editChip($event)"
        >
          <input id="signal-km-chips" placeholder="Add a kilometre, then Enter" />
        </sbb-chip-group>
        <sbb-hint>Click a value to edit it, then Enter.</sbb-hint>
      </sbb-form-field>
      <sbb-form-field size="s">
        <label for="signal-location">Location (m)</label>
        <input
          id="signal-location"
          type="number"
          min="0"
          [value]="signal().location"
          (change)="emitLocation($event)"
        />
        <sbb-hint>
          Metres from the start of {{ signal().segmentProfileId }}. Orders the Journey.
        </sbb-hint>
      </sbb-form-field>
      <p class="note">Prototype: a kilometre reference is not written to the file yet.</p>
    } @else {
    <div>
      @if (pos.kind === 'km') {
        <sbb-form-field size="s">
          <label for="signal-km">Kilometre</label>
          <input
            id="signal-km"
            type="number"
            [step]="kilometreStep()"
            [disabled]="pos.values.length > 1"
            [value]="pos.values[0]"
            (change)="resetKilometre($event, pos.values[0])"
          />
          @if (pos.values.length > 1) {
            <sbb-hint>
              Two lines meet here: km {{ pos.values.join(' and km ') }}. A line change is not
              edited.
            </sbb-hint>
          } @else if (variant() === 'A') {
            <sbb-hint>
              {{ signal().location }} m from the start of {{ signal().segmentProfileId }}.
            </sbb-hint>
          } @else if (variant() === 'C') {
            <sbb-hint>The kilometre reference point at this Signal.</sbb-hint>
          }
        </sbb-form-field>
      }
      @if (pos.kind === 'm') {
        <sbb-form-field size="s">
          <label for="signal-location">Location (m)</label>
          <input
            id="signal-location"
            type="number"
            min="0"
            [value]="signal().location"
            (change)="emitLocation($event)"
          />
          <sbb-hint>{{ signal().segmentProfileId }} has no kilometre reference point.</sbb-hint>
        </sbb-form-field>
      }
    </div>
    @if (pos.kind === 'km') {
      <p class="note">Prototype: a typed kilometre is not written to the file yet.</p>
    }
    }
  `,
})
export class SignalForm {
  readonly signal = input.required<Signal>();
  /** PROTOTYPE (#50): which kilometre variant the location fields follow. */
  readonly variant = input<KilometreVariant>('A');
  protected readonly position = computed(() => positionText(this.signal(), this.variant()));
  protected readonly kilometreStep = computed(
    () => ({ A: '0.001', B: '0.1', C: '0.0001' })[this.variant()],
  );
  /** The prototype writes no kilometre. The field shows the value from the file again. */
  protected resetKilometre(event: Event, value: string): void {
    (event.target as HTMLInputElement).value = value;
  }
  /** PROTOTYPE variant B: the kilometre references as chips, kept in the form only. */
  protected readonly kilometreChips = linkedSignal<readonly string[]>(() =>
    (this.signal().kilometres ?? []).map(String),
  );
  protected setKilometreChips(event: Event): void {
    const value = (event.currentTarget as unknown as { value: unknown }).value;
    if (Array.isArray(value)) {
      this.kilometreChips.set(value.filter((item) => Number.isFinite(Number(item))));
    }
  }
  /** A click on a chip's text, not on its delete button, moves its value back into the input. */
  protected editChip(event: Event): void {
    const path = event.composedPath();
    const chipIndex = path.findIndex(
      (node) => node instanceof HTMLElement && node.localName === 'sbb-chip',
    );
    const onButton = path
      .slice(0, Math.max(chipIndex, 0))
      .some((node) => node instanceof HTMLElement && node.localName === 'button');
    if (chipIndex < 0 || onButton) {
      return;
    }
    const chip = String((path[chipIndex] as unknown as { value: unknown }).value);
    const input = (event.currentTarget as HTMLElement).querySelector('input');
    this.kilometreChips.update((chips) => chips.filter((item) => item !== chip));
    if (input) {
      input.value = chip;
      input.focus();
    }
  }

  readonly signalNameChange = output<string>();
  readonly functionsChange = output<readonly string[]>();
  readonly locationChange = output<number>();

  /** The values when this Signal was selected, so a stored edit never rewrites the typed name. */
  protected readonly initial = computed(() => this.signal(), { equal: (a, b) => a.key === b.key });
  protected readonly functionQuery = signal('');
  /** Lyne's autocomplete does not filter its options, so the form does. */
  protected readonly availableFunctions = computed(() => {
    const query = this.functionQuery().trim().toLowerCase();
    return SIGNAL_FUNCTIONS.filter(
      (value) => !this.signal().functions.includes(value) && value.toLowerCase().includes(query),
    );
  });

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  /** The chip group's change event bubbles up from its input, so read the group itself. */
  protected emitFunctions(event: Event): void {
    const value = (event.currentTarget as unknown as { value: unknown }).value;
    if (!Array.isArray(value)) {
      return;
    }
    // Typed text is not a function. A value from the file stays, even one the XSD does not allow.
    const known: readonly string[] = [...SIGNAL_FUNCTIONS, ...this.signal().functions];
    const functions = value.filter((item): item is string => known.includes(item));
    if (functions.join() !== this.signal().functions.join()) {
      this.functionsChange.emit(functions);
    }
  }

  protected emitLocation(event: Event): void {
    const input = event.target as HTMLInputElement;
    const location = input.value.trim() === '' ? NaN : Number(input.value);
    if (isLocation(location)) {
      this.locationChange.emit(location);
    } else {
      input.value = String(this.signal().location);
    }
  }
}
