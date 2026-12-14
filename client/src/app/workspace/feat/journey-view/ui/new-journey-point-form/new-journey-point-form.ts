import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, input, linkedSignal, output, signal } from '@angular/core';
import { SbbAutocomplete } from '@sbb-esta/lyne-angular/autocomplete';
import { SbbChipGroup } from '@sbb-esta/lyne-angular/chip';
import { SbbError, SbbFormField, SbbHint } from '@sbb-esta/lyne-angular/form-field';
import { SbbOption } from '@sbb-esta/lyne-angular/option';
import { SbbRadioButton } from '@sbb-esta/lyne-angular/radio-button';
import { SbbRadioButtonGroup } from '@sbb-esta/lyne-angular/radio-button-group';
import {
  completeLocationCode,
  NEW_SERVICE_POINT_COUNTRY,
  parseKilometre,
  SIGNAL_FUNCTIONS,
  STOP_SKIP_PASS,
  type JourneyPointDraft,
  type JourneyPointKind,
  type StopSkipPass,
} from '../../../../domain';
import { injectMessages } from '../../../../util';

/** Every field of a new JourneyPoint. Emits the draft after every change. */
@Component({
  imports: [
    SbbAutocomplete,
    SbbChipGroup,
    NgTemplateOutlet,
    SbbError,
    SbbFormField,
    SbbHint,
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
      <p class="note">{{ m().journeyPointForm.timingPointIdGenerated }}</p>
      <sbb-form-field size="s">
        <label for="new-service-point-name">{{ m().journeyPointForm.name }}</label>
        <input id="new-service-point-name" (input)="name.set(value($event))" />
      </sbb-form-field>
      <sbb-form-field size="s">
        <label for="new-service-point-abbreviation">{{ m().journeyPointForm.abbreviation }}</label>
        <input id="new-service-point-abbreviation" (input)="abbreviation.set(value($event))" />
      </sbb-form-field>
      <div class="pair">
        <sbb-form-field size="s">
          <label for="new-service-point-country">{{ m().journeyPointForm.country }}</label>
          <input
            id="new-service-point-country"
            [value]="countryCode()"
            (input)="countryCode.set(value($event))"
          />
        </sbb-form-field>
        <sbb-form-field size="s">
          <label for="new-service-point-code">{{ m().journeyPointForm.primaryLocationCode }}</label>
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
        [attr.aria-label]="m().journeyPointForm.stopSkipPass"
        [value]="stopSkipPass()"
        (change)="stopSkipPass.set(value($event))"
      >
        @for (option of stopSkipPassOptions; track option) {
          <sbb-radio-button [value]="option">{{ m().terms.stopSkipPass[option] }}</sbb-radio-button>
        }
      </sbb-radio-button-group>
      <ng-container [ngTemplateOutlet]="kilometreField" />
    } @else {
      <p class="note">{{ m().journeyPointForm.signalIdGenerated }}</p>
      <sbb-form-field size="s">
        <label for="new-signal-name">{{ m().journeyPointForm.signalName }}</label>
        <input id="new-signal-name" (input)="signalName.set(value($event))" />
      </sbb-form-field>
      <!-- Lyne labels a chip when it creates it, so another language builds the field anew. -->
      @for (label of [functionLabel()]; track label) {
        <sbb-form-field size="s">
          <label for="new-signal-functions">{{ m().journeyPointForm.functions }}</label>
          <sbb-chip-group
            [displayWith]="functionLabel()"
            [value]="[...functions()]"
            (change)="readFunctions($event)"
          >
            <input
              #functionInput
              id="new-signal-functions"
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
      <ng-container [ngTemplateOutlet]="kilometreField" />
    }
    <ng-template #kilometreField>
      <sbb-form-field size="s">
        <label for="new-kilometre-reference">{{ m().journeyPointForm.kilometreReference }}</label>
        <input
          id="new-kilometre-reference"
          type="number"
          step="any"
          (input)="kilometre.set(value($event))"
        />
        <sbb-hint>{{ m().journeyPointForm.kilometreInterpolated }}</sbb-hint>
      </sbb-form-field>
    </ng-template>
  `,
})
export class NewJourneyPointForm {
  readonly kind = input.required<JourneyPointKind>();
  readonly suggestedPrimaryLocationCode = input.required<string>();
  readonly locationCodeError = input<string>();
  /** Undefined while the location code is incomplete. */
  readonly draftChange = output<JourneyPointDraft | undefined>();

  protected readonly m = injectMessages();
  protected readonly stopSkipPassOptions = STOP_SKIP_PASS;
  protected readonly name = signal('');
  protected readonly abbreviation = signal('');
  protected readonly countryCode = signal(NEW_SERVICE_POINT_COUNTRY);
  protected readonly primaryLocationCode = linkedSignal(() => this.suggestedPrimaryLocationCode());
  protected readonly stopSkipPass = signal<StopSkipPass>('Stopping_Point');
  protected readonly kilometre = signal('');
  protected readonly signalName = signal('');
  protected readonly functions = signal<readonly string[]>([]);
  protected readonly functionQuery = signal('');
  protected readonly availableFunctions = computed(() => {
    const query = this.functionQuery().trim().toLowerCase();
    const label = this.functionLabel();
    return SIGNAL_FUNCTIONS.filter(
      (value) =>
        !this.functions().includes(value) &&
        (value.toLowerCase().includes(query) || label(value).toLowerCase().includes(query)),
    );
  });
  /** Shows a Signal function in the language of the user interface, or as it is in the file. */
  protected readonly functionLabel = computed(() => {
    const labels = this.m().terms.signalFunctions;
    return (value: string) => labels[value] ?? value;
  });

  private readonly draft = computed<JourneyPointDraft | undefined>(() => {
    const kilometreReference = parseKilometre(this.kilometre());
    if (this.kind() === 'signal') {
      return {
        kind: 'signal',
        signalName: this.signalName(),
        functions: this.functions(),
        kilometreReference,
      };
    }
    const code = completeLocationCode({
      countryCode: this.countryCode(),
      primaryLocationCode: this.primaryLocationCode(),
    });
    return (
      code && {
        kind: 'servicePoint',
        name: this.name(),
        abbreviation: this.abbreviation(),
        ...code,
        stopSkipPass: this.stopSkipPass(),
        kilometreReference,
      }
    );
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
