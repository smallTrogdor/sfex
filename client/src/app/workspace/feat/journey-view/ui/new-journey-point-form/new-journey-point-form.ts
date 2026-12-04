// PROTOTYPE (prototype/add-flow-main): every field of a new Service Point or Signal, before it is
// placed. Emits the complete draft after every change.

import { Component, computed, effect, input, linkedSignal, output, signal } from '@angular/core';
import { SbbAutocomplete } from '@sbb-esta/lyne-angular/autocomplete';
import { SbbChipGroup } from '@sbb-esta/lyne-angular/chip';
import { SbbError, SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbOption } from '@sbb-esta/lyne-angular/option';
import { SbbRadioButton } from '@sbb-esta/lyne-angular/radio-button';
import { SbbRadioButtonGroup } from '@sbb-esta/lyne-angular/radio-button-group';
import {
  NEW_SERVICE_POINT_COUNTRY,
  SIGNAL_FUNCTIONS,
  STOP_SKIP_PASS,
  type JourneyPointDraft,
  type StopSkipPass,
} from '../../../../domain';

@Component({
  imports: [
    SbbAutocomplete,
    SbbChipGroup,
    SbbError,
    SbbFormField,
    SbbOption,
    SbbRadioButton,
    SbbRadioButtonGroup,
  ],
  selector: 'app-new-journey-point-form',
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
      grid-template-columns: 6rem 1fr;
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
    @if (kind() === 'servicePoint') {
      <p class="note">The TP_ID is generated when you place the Service Point.</p>
      <sbb-form-field size="s">
        <label for="new-service-point-name">Name</label>
        <input id="new-service-point-name" (input)="name.set(value($event))" />
      </sbb-form-field>
      <sbb-form-field size="s">
        <label for="new-service-point-abbreviation">Abbreviation</label>
        <input id="new-service-point-abbreviation" (input)="abbreviation.set(value($event))" />
      </sbb-form-field>
      <div class="pair">
        <sbb-form-field size="s">
          <label for="new-service-point-country">Country</label>
          <input
            id="new-service-point-country"
            [value]="countryCode()"
            (input)="countryCode.set(value($event))"
          />
        </sbb-form-field>
        <sbb-form-field size="s">
          <label for="new-service-point-code">Primary location code</label>
          <input
            id="new-service-point-code"
            [value]="primaryLocationCode()"
            (input)="primaryLocationCode.set(value($event))"
          />
          @if (locationCodeError()) {
            <sbb-error>{{ locationCodeError() }}</sbb-error>
          }
        </sbb-form-field>
      </div>
      <sbb-radio-button-group
        orientation="horizontal"
        size="s"
        aria-label="Stop, skip or pass"
        [value]="stopSkipPass()"
        (change)="stopSkipPass.set(value($event))"
      >
        @for (option of stopSkipPassOptions; track option.value) {
          <sbb-radio-button [value]="option.value">{{ option.label }}</sbb-radio-button>
        }
      </sbb-radio-button-group>
    } @else {
      <p class="note">The physical signal id is generated when you place the Signal.</p>
      <sbb-form-field size="s">
        <label for="new-signal-name">Signal name</label>
        <input id="new-signal-name" (input)="signalName.set(value($event))" />
      </sbb-form-field>
      <sbb-form-field size="s">
        <label for="new-signal-functions">Functions</label>
        <sbb-chip-group [value]="[...functions()]" (change)="readFunctions($event)">
          <input
            #functionInput
            id="new-signal-functions"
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
    }
  `,
})
export class NewJourneyPointForm {
  readonly kind = input.required<'servicePoint' | 'signal'>();
  readonly suggestedPrimaryLocationCode = input.required<string>();
  /** Why the last add was refused. */
  readonly locationCodeError = input<string>();
  /** Undefined while a required field is blank. */
  readonly draftChange = output<JourneyPointDraft | undefined>();

  protected readonly stopSkipPassOptions = STOP_SKIP_PASS;
  protected readonly name = signal('');
  protected readonly abbreviation = signal('');
  protected readonly countryCode = signal(NEW_SERVICE_POINT_COUNTRY);
  protected readonly primaryLocationCode = linkedSignal(() => this.suggestedPrimaryLocationCode());
  protected readonly stopSkipPass = signal<StopSkipPass>('Stopping_Point');
  protected readonly signalName = signal('');
  protected readonly functions = signal<readonly string[]>([]);
  protected readonly functionQuery = signal('');
  protected readonly availableFunctions = computed(() => {
    const query = this.functionQuery().trim().toLowerCase();
    return SIGNAL_FUNCTIONS.filter(
      (value) => !this.functions().includes(value) && value.toLowerCase().includes(query),
    );
  });

  private readonly draft = computed<JourneyPointDraft | undefined>(() => {
    if (this.kind() === 'signal') {
      return { kind: 'signal', signalName: this.signalName(), functions: this.functions() };
    }
    if (!this.countryCode().trim() || !this.primaryLocationCode().trim()) {
      return undefined;
    }
    return {
      kind: 'servicePoint',
      name: this.name(),
      abbreviation: this.abbreviation(),
      countryCode: this.countryCode(),
      primaryLocationCode: this.primaryLocationCode(),
      stopSkipPass: this.stopSkipPass(),
    };
  });

  constructor() {
    effect(() => this.draftChange.emit(this.draft()));
  }

  protected value<T extends string>(event: Event): T {
    return (event.target as HTMLInputElement).value as T;
  }

  /** The chip group's change event bubbles up from its input, so read the group itself. */
  protected readFunctions(event: Event): void {
    const value = (event.currentTarget as unknown as { value: unknown }).value;
    if (Array.isArray(value)) {
      const known: readonly string[] = SIGNAL_FUNCTIONS;
      this.functions.set(value.filter((item): item is string => known.includes(item)));
    }
  }
}
