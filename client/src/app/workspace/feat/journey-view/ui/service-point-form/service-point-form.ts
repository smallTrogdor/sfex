import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { SbbChipGroup } from '@sbb-esta/lyne-angular/chip';
import { SbbError, SbbFormField, SbbHint } from '@sbb-esta/lyne-angular/form-field';
import { SbbRadioButton } from '@sbb-esta/lyne-angular/radio-button';
import { SbbRadioButtonGroup } from '@sbb-esta/lyne-angular/radio-button-group';
import {
  isLocation,
  positionText,
  STOP_SKIP_PASS,
  type KilometreVariant,
  type LocationCode,
  type ServicePoint,
  type StopSkipPass,
} from '../../../../domain';

/** PROTOTYPE: the value of the chip a click landed on, unless it landed on its delete button. */
function chipOfClick(event: Event): string | undefined {
  const path = event.composedPath();
  const chipIndex = path.findIndex(
    (node) => node instanceof HTMLElement && node.localName === 'sbb-chip',
  );
  const onButton = path
    .slice(0, Math.max(chipIndex, 0))
    .some((node) => node instanceof HTMLElement && node.localName === 'button');
  return chipIndex < 0 || onButton
    ? undefined
    : String((path[chipIndex] as unknown as { value: unknown }).value);
}

/** The fields of a Service Point. Each field emits on every change. */
@Component({
  imports: [SbbChipGroup, SbbError, SbbFormField, SbbHint, SbbRadioButton, SbbRadioButtonGroup],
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
    .pair.locations {
      grid-template-columns: 1fr 1fr;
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
        <sbb-hint>Occurs {{ timingPointIdCount() }} times in this Journey.</sbb-hint>
      }
      @if (timingPointIdError()) {
        <sbb-error>{{ timingPointIdError() }}</sbb-error>
      }
    </sbb-form-field>
    @if (!sp.tafTapLocationFound) {
      <p class="note">
        The SegmentProfile {{ sp.segmentProfileId }} has no TAF_TAP_Location with this location
        code, so the name and abbreviation cannot be edited.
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
          (input)="countryCode.set(value($event))"
          (change)="emitLocationCode()"
        />
      </sbb-form-field>
      <sbb-form-field size="s">
        <label for="service-point-code">Primary location code</label>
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
    @let pos = position();
    @if (variant() === 'B') {
      <sbb-form-field size="s">
        <label for="service-point-km-chips">Kilometre references</label>
        <sbb-chip-group
          [value]="[...kilometreChips()]"
          (change)="setKilometreChips($event)"
          (click)="editChip($event)"
        >
          <input id="service-point-km-chips" placeholder="Add a kilometre, then Enter" />
        </sbb-chip-group>
        <sbb-hint>Click a value to edit it, then Enter.</sbb-hint>
      </sbb-form-field>
      <sbb-form-field size="s">
        <label for="service-point-location">Location (m)</label>
        <input
          id="service-point-location"
          type="number"
          min="0"
          [value]="sp.location"
          (change)="emitLocation($event)"
        />
        <sbb-hint>Metres from the start of {{ sp.segmentProfileId }}. Orders the Journey.</sbb-hint>
      </sbb-form-field>
      <p class="note">Prototype: a kilometre reference is not written to the file yet.</p>
    } @else {
    <div [class.locations]="true">
      @if (pos.kind === 'km') {
        <sbb-form-field size="s">
          <label for="service-point-km">Kilometre</label>
          <input
            id="service-point-km"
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
            <sbb-hint>{{ sp.location }} m from the start of {{ sp.segmentProfileId }}.</sbb-hint>
          } @else if (variant() === 'C') {
            <sbb-hint>The kilometre reference point at this Service Point.</sbb-hint>
          }
        </sbb-form-field>
      }
      @if (pos.kind === 'm') {
        <sbb-form-field size="s">
          <label for="service-point-location">Location (m)</label>
          <input
            id="service-point-location"
            type="number"
            min="0"
            [value]="sp.location"
            (change)="emitLocation($event)"
          />
          <sbb-hint>{{ sp.segmentProfileId }} has no kilometre reference point.</sbb-hint>
        </sbb-form-field>
      }
    </div>
    @if (pos.kind === 'km') {
      <p class="note">Prototype: a typed kilometre is not written to the file yet.</p>
    }
    }
  `,
})
export class ServicePointForm {
  readonly servicePoint = input.required<ServicePoint>();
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

  /** PROTOTYPE (#50): which kilometre variant the location fields follow. */
  readonly variant = input<KilometreVariant>('A');
  protected readonly position = computed(() => positionText(this.servicePoint(), this.variant()));
  protected readonly kilometreStep = computed(
    () => ({ A: '0.001', B: '0.1', C: '0.0001' })[this.variant()],
  );
  /** The prototype writes no kilometre. The field shows the value from the file again. */
  protected resetKilometre(event: Event, value: string): void {
    (event.target as HTMLInputElement).value = value;
  }
  /** PROTOTYPE variant B: the kilometre references as chips, kept in the form only. */
  protected readonly kilometreChips = linkedSignal<readonly string[]>(() =>
    (this.servicePoint().kilometres ?? []).map(String),
  );
  protected setKilometreChips(event: Event): void {
    const value = (event.currentTarget as unknown as { value: unknown }).value;
    if (Array.isArray(value)) {
      this.kilometreChips.set(value.filter((item) => Number.isFinite(Number(item))));
    }
  }
  /** A click on a chip's text, not on its delete button, moves its value back into the input. */
  protected editChip(event: Event): void {
    const chip = chipOfClick(event);
    if (!chip) {
      return;
    }
    const input = (event.currentTarget as HTMLElement).querySelector('input');
    this.kilometreChips.update((chips) => chips.filter((item) => item !== chip));
    if (input) {
      input.value = chip;
      input.focus();
    }
  }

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
