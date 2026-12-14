import { Component, computed, input, output, signal } from '@angular/core';
import { SbbAutocomplete } from '@sbb-esta/lyne-angular/autocomplete';
import { SbbChipGroup } from '@sbb-esta/lyne-angular/chip';
import { SbbFormField, SbbHint } from '@sbb-esta/lyne-angular/form-field';
import { SbbOption } from '@sbb-esta/lyne-angular/option';
import { isLocation, SIGNAL_FUNCTIONS, type Signal } from '../../../../domain';
import { injectMessages } from '../../../../util';
import { KilometreReferences } from '../kilometre-references';

/** The fields of a Signal. Each field emits on every change. */
@Component({
  imports: [KilometreReferences, SbbAutocomplete, SbbChipGroup, SbbFormField, SbbHint, SbbOption],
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
  `,
  template: `
    <sbb-form-field size="s">
      <label for="signal-name">{{ m().journeyPointForm.signalName }}</label>
      <input
        id="signal-name"
        [value]="initial().signalName ?? ''"
        (input)="signalNameChange.emit(value($event))"
      />
    </sbb-form-field>
    <!-- Lyne labels a chip when it creates it, so another language builds the field anew. -->
    @for (label of [functionLabel()]; track label) {
      <sbb-form-field size="s">
        <label for="signal-functions">{{ m().journeyPointForm.functions }}</label>
        <sbb-chip-group
          [displayWith]="functionLabel()"
          [value]="[...signal().functions]"
          (change)="emitFunctions($event)"
        >
          <input
            #functionInput
            id="signal-functions"
            [placeholder]="m().journeyPointForm.addFunction"
            (input)="functionQuery.set(functionInput.value)"
          />
        </sbb-chip-group>
        <sbb-autocomplete>
          @for (value of availableFunctions(); track value) {
            <sbb-option [value]="value">{{ functionLabel()(value) }}</sbb-option>
          }
        </sbb-autocomplete>
      </sbb-form-field>
    }
    <app-kilometre-references
      inputId="signal-kilometres"
      [values]="signal().kilometreReferences"
      (valuesChange)="kilometreReferencesChange.emit($event)"
    />
    <sbb-form-field size="s">
      <label for="signal-location">{{ m().journeyPointForm.location }}</label>
      <input
        id="signal-location"
        type="number"
        min="0"
        [value]="signal().location"
        (change)="emitLocation($event)"
      />
      <sbb-hint>
        {{ m().journeyPointForm.locationHint }}
        @if (signal().kilometreReferences.length === 0) {
          {{ m().journeyPointForm.noReferencePointAtSignal(signal().segmentProfileId) }}
        }
      </sbb-hint>
    </sbb-form-field>
  `,
})
export class SignalForm {
  readonly signal = input.required<Signal>();

  readonly signalNameChange = output<string>();
  readonly functionsChange = output<readonly string[]>();
  readonly locationChange = output<number>();
  readonly kilometreReferencesChange = output<readonly number[]>();

  /** The values when this Signal was selected, so a stored edit never rewrites the typed name. */
  protected readonly initial = computed(() => this.signal(), { equal: (a, b) => a.key === b.key });
  protected readonly m = injectMessages();
  protected readonly functionQuery = signal('');
  /** Lyne's autocomplete does not filter its options, so the form does. */
  protected readonly availableFunctions = computed(() => {
    const query = this.functionQuery().trim().toLowerCase();
    const label = this.functionLabel();
    return SIGNAL_FUNCTIONS.filter(
      (value) =>
        !this.signal().functions.includes(value) &&
        (value.toLowerCase().includes(query) || label(value).toLowerCase().includes(query)),
    );
  });
  /** Shows a Signal function in the language of the user interface, or as it is in the file. */
  protected readonly functionLabel = computed(() => {
    const labels = this.m().terms.signalFunctions;
    return (value: string) => labels[value] ?? value;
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
