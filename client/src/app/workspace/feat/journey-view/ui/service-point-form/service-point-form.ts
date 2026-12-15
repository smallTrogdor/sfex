import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { SbbError, SbbFormField, SbbHint } from '@sbb-esta/lyne-angular/form-field';
import { SbbRadioButton } from '@sbb-esta/lyne-angular/radio-button';
import { SbbRadioButtonGroup } from '@sbb-esta/lyne-angular/radio-button-group';
import {
  isLocation,
  STOP_SKIP_PASS,
  type LocationCode,
  type ServicePoint,
  type StopSkipPass,
} from '../../../../domain';
import { injectMessages } from '../../../../util';
import { KilometreReferences } from '../kilometre-references';

/** The fields of a Service Point. Each field emits on every change. */
@Component({
  imports: [
    KilometreReferences,
    SbbError,
    SbbFormField,
    SbbHint,
    SbbRadioButton,
    SbbRadioButtonGroup,
  ],
  selector: 'app-service-point-form',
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
    @let sp = servicePoint();
    <sbb-form-field size="s">
      <label for="service-point-tp-id">TP_ID</label>
      <input
        id="service-point-tp-id"
        [value]="initial().timingPointId"
        (change)="timingPointIdChange.emit(value($event))"
      />
      @if (timingPointIdCount() > 1) {
        <sbb-hint>{{ m().journeyPointForm.occurs(timingPointIdCount()) }}</sbb-hint>
      }
      @if (timingPointIdError()) {
        <sbb-error>{{ timingPointIdError() }}</sbb-error>
      }
    </sbb-form-field>
    @if (!sp.tafTapLocationFound) {
      <p class="note">{{ m().journeyPointForm.noTafTapLocation(sp.segmentProfileId) }}</p>
    }
    <sbb-form-field size="s">
      <label for="service-point-name">{{ m().journeyPointForm.name }}</label>
      <input
        id="service-point-name"
        [disabled]="!sp.tafTapLocationFound"
        [value]="initial().name ?? ''"
        (input)="nameChange.emit(value($event))"
      />
    </sbb-form-field>
    <sbb-form-field size="s">
      <label for="service-point-abbreviation">{{ m().journeyPointForm.abbreviation }}</label>
      <input
        id="service-point-abbreviation"
        [disabled]="!sp.tafTapLocationFound"
        [value]="initial().abbreviation ?? ''"
        (input)="abbreviationChange.emit(value($event))"
      />
    </sbb-form-field>
    <div class="pair">
      <sbb-form-field size="s">
        <label for="service-point-country">{{ m().journeyPointForm.country }}</label>
        <input
          id="service-point-country"
          [value]="countryCode()"
          (input)="countryCode.set(value($event))"
          (change)="emitLocationCode()"
        />
      </sbb-form-field>
      <sbb-form-field size="s">
        <label for="service-point-code">{{ m().journeyPointForm.primaryLocationCode }}</label>
        <input
          id="service-point-code"
          [value]="primaryLocationCode()"
          (input)="primaryLocationCode.set(value($event))"
          (change)="emitLocationCode()"
        />
        @if (locationCodeError()) {
          <sbb-error>{{ locationCodeError() }}</sbb-error>
        }
      </sbb-form-field>
    </div>
    @if (!basicOnly()) {
    <sbb-radio-button-group
      orientation="horizontal"
      size="s"
      [attr.aria-label]="m().journeyPointForm.stopSkipPass"
      [value]="sp.stopSkipPass ?? null"
      (change)="stopSkipPassChange.emit(value($event))"
    >
      @for (option of stopSkipPass; track option) {
        <sbb-radio-button [value]="option">{{ m().terms.stopSkipPass[option] }}</sbb-radio-button>
      }
    </sbb-radio-button-group>
    }
    <app-kilometre-references
      inputId="service-point-kilometres"
      [values]="sp.kilometreReferences"
      (valuesChange)="kilometreReferencesChange.emit($event)"
    />
    <sbb-form-field size="s">
      <label for="service-point-location">{{ m().journeyPointForm.location }}</label>
      <input
        id="service-point-location"
        type="number"
        min="0"
        [value]="sp.location"
        (change)="emitLocation($event)"
      />
      <sbb-hint>
        {{ m().journeyPointForm.locationHint }}
        @if (sp.kilometreReferences.length === 0) {
          {{ m().journeyPointForm.noReferencePointAtServicePoint(sp.segmentProfileId) }}
        }
      </sbb-hint>
    </sbb-form-field>
  `,
})
export class ServicePointForm {
  readonly servicePoint = input.required<ServicePoint>();
  /** PROTOTYPE (#142): the Basic tab has no stop, skip or pass. */
  readonly basicOnly = input(false);
  /** Why the last location code was refused. */
  readonly locationCodeError = input<string>();
  /** Why the last TP_ID was refused. */
  readonly timingPointIdError = input<string>();
  /** How many Service Points of the Journey have this TP_ID, this one included. */
  readonly timingPointIdCount = input(1);

  readonly timingPointIdChange = output<string>();
  readonly nameChange = output<string>();
  readonly abbreviationChange = output<string>();
  readonly locationCodeChange = output<LocationCode>();
  readonly stopSkipPassChange = output<StopSkipPass>();
  readonly locationChange = output<number>();
  readonly kilometreReferencesChange = output<readonly number[]>();

  protected readonly m = injectMessages();
  protected readonly stopSkipPass = STOP_SKIP_PASS;

  /**
   * The values when this Service Point was selected. The text fields bind to these, not to the
   * live JourneyPoint, so a stored edit never rewrites what the user is typing.
   */
  protected readonly initial = computed(() => this.servicePoint(), {
    equal: (a, b) => a.key === b.key,
  });
  protected readonly countryCode = linkedSignal(() => this.initial().countryCode ?? '');
  protected readonly primaryLocationCode = linkedSignal(
    () => this.initial().primaryLocationCode ?? '',
  );

  protected value<T extends string>(event: Event): T {
    return (event.target as HTMLInputElement).value as T;
  }

  protected emitLocationCode(): void {
    this.locationCodeChange.emit({
      countryCode: this.countryCode(),
      primaryLocationCode: this.primaryLocationCode(),
    });
  }

  protected emitLocation(event: Event): void {
    const input = event.target as HTMLInputElement;
    const location = input.value.trim() === '' ? NaN : Number(input.value);
    if (isLocation(location)) {
      this.locationChange.emit(location);
    } else {
      input.value = String(this.servicePoint().location);
    }
  }
}
