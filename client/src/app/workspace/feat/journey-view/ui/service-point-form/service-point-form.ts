import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { SbbError, SbbFormField, SbbHint } from '@sbb-esta/lyne-angular/form-field';
import { SbbRadioButton } from '@sbb-esta/lyne-angular/radio-button';
import { SbbRadioButtonGroup } from '@sbb-esta/lyne-angular/radio-button-group';
import { STOP_SKIP_PASS, type ServicePointRow, type StopSkipPass } from '../../../../domain';

export interface LocationCodeDraft {
  readonly countryCode: string;
  readonly primaryLocationCode: string;
}

/** The fields of a Service Point. Each field emits on every change. */
@Component({
  imports: [SbbError, SbbFormField, SbbHint, SbbRadioButton, SbbRadioButtonGroup],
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
    code {
      color: var(--sbb-color-3);
    }
  `,
  template: `
    @let sp = servicePoint();
    <p class="note">
      TP_ID <code>{{ sp.timingPointId }}</code> (not editable)
    </p>
    @if (!sp.tafTapLocationFound) {
      <p class="note">
        No uploaded SegmentProfile defines the TAF_TAP_Location with this location code, so the name
        and abbreviation cannot be edited.
      </p>
    }
    <sbb-form-field size="s">
      <label for="service-point-name">Name</label>
      <input
        id="service-point-name"
        [disabled]="!sp.tafTapLocationFound"
        [value]="initial().name ?? ''"
        (input)="nameChange.emit(value($event))"
      />
    </sbb-form-field>
    <sbb-form-field size="s">
      <label for="service-point-abbreviation">Abbreviation</label>
      <input
        id="service-point-abbreviation"
        [disabled]="!sp.tafTapLocationFound"
        [value]="initial().abbreviation ?? ''"
        (input)="abbreviationChange.emit(value($event))"
      />
    </sbb-form-field>
    <div class="pair">
      <sbb-form-field size="s">
        <label for="service-point-country">Country</label>
        <input
          id="service-point-country"
          [value]="countryCode()"
          (input)="countryCode.set(value($event)); emitLocationCode()"
        />
      </sbb-form-field>
      <sbb-form-field size="s">
        <label for="service-point-code">Primary location code</label>
        <input
          id="service-point-code"
          [value]="primaryLocationCode()"
          (input)="primaryLocationCode.set(value($event)); emitLocationCode()"
        />
        @if (locationCodeError()) {
          <sbb-error>{{ locationCodeError() }}</sbb-error>
        }
      </sbb-form-field>
    </div>
    @if (sharedWith().length > 0) {
      <p class="note">
        Name, abbreviation and location code also change for {{ sharedWith().join(', ') }}.
      </p>
    }
    <sbb-radio-button-group
      orientation="horizontal"
      size="s"
      aria-label="Stop, skip or pass"
      [value]="sp.stopSkipPass ?? null"
      (change)="stopSkipPassChange.emit(value($event))"
    >
      @for (option of stopSkipPass; track option.value) {
        <sbb-radio-button [value]="option.value">{{ option.label }}</sbb-radio-button>
      }
    </sbb-radio-button-group>
    <sbb-form-field size="s">
      <label for="service-point-location">Location (m)</label>
      <input
        id="service-point-location"
        type="number"
        min="0"
        [value]="sp.location"
        (change)="emitLocation($event)"
      />
      <sbb-hint>Metres from the start of the SegmentProfile.</sbb-hint>
    </sbb-form-field>
  `,
})
export class ServicePointForm {
  readonly servicePoint = input.required<ServicePointRow>();
  /** Why the last location code was refused. */
  readonly locationCodeError = input<string>();
  /** Names of the other Service Points that share the TAF_TAP_Location. */
  readonly sharedWith = input<readonly string[]>([]);

  readonly nameChange = output<string>();
  readonly abbreviationChange = output<string>();
  readonly locationCodeChange = output<LocationCodeDraft>();
  readonly stopSkipPassChange = output<StopSkipPass>();
  readonly locationChange = output<number>();

  protected readonly stopSkipPass = STOP_SKIP_PASS;

  /**
   * The values when this Service Point was selected. The text fields bind to these, not to the
   * live row, so a stored edit never rewrites what the user is typing.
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
    if (Number.isFinite(location) && location >= 0) {
      this.locationChange.emit(location);
    } else {
      input.value = String(this.servicePoint().location);
    }
  }
}
