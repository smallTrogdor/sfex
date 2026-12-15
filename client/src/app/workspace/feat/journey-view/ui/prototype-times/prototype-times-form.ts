// PROTOTYPE (#142): the edit form for the four times and the Stop type, in three variants.
// A: one date-and-time input per time. B: a compact strip with a typed time of day and a day
// stepper. C: a date input and a time input per time. Throwaway.
import { Component, computed, input, output } from '@angular/core';
import { SbbAutocomplete } from '@sbb-esta/lyne-angular/autocomplete';
import { SbbMiniButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbDateInput } from '@sbb-esta/lyne-angular/date-input';
import { SbbDatepicker, SbbDatepickerToggle } from '@sbb-esta/lyne-angular/datepicker';
import { SbbFormField, SbbHint } from '@sbb-esta/lyne-angular/form-field';
import { SbbTimeInput } from '@sbb-esta/lyne-angular/time-input';
import { SbbOption } from '@sbb-esta/lyne-angular/option';
import { SbbRadioButton } from '@sbb-esta/lyne-angular/radio-button';
import { SbbRadioButtonGroup } from '@sbb-esta/lyne-angular/radio-button-group';
import { injectMessages } from '../../../../util';
import {
  ACTIVITIES,
  STOP_SKIP_PASS,
  type StopSkipPass,
  activityLabel,
  formatDate,
  formatTime,
  localDate,
  TIME_FIELDS,
  toUtc,
  type ServicePoint,
  type StopType,
  type TimeField,
} from '../../../../domain';

export interface TimeChange {
  readonly field: TimeField;
  /** The UTC text for the file, or undefined to clear the time. */
  readonly value: string | undefined;
}

type TriState = 'unset' | 'true' | 'false';

@Component({
  imports: [
    SbbAutocomplete,
    SbbDateInput,
    SbbDatepicker,
    SbbDatepickerToggle,
    SbbFormField,
    SbbTimeInput,
    SbbHint,
    SbbMiniButton,
    SbbOption,
    SbbRadioButton,
    SbbRadioButtonGroup,
    SbbSecondaryButton,
  ],
  selector: 'app-prototype-times-form',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    sbb-form-field {
      width: 100%;
      min-width: 0;
    }
    .lyne sbb-form-field {
      --sbb-form-field-min-width: 0;
      --sbb-form-field-padding-inline: 0.5rem;
    }
    h4 {
      margin: 0.5rem 0 0;
      font-size: 0.875rem;
    }
    .note {
      margin: 0;
      font-size: 0.875rem;
      color: var(--sbb-color-4);
    }
    .field {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 0.5rem;
      align-items: start;
    }
    .split {
      display: grid;
      grid-template-columns: 1fr 1fr auto;
      gap: 0.5rem;
      align-items: start;
    }
    .lyne {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 7rem 1.5rem;
      justify-items: stretch;
      gap: 0.5rem;
      align-items: center;
    }
    .caption {
      grid-column: 1 / -1;
      margin: 0 0 -0.25rem;
      font-size: 0.875rem;
    }
    .caption {
      grid-column: 1 / -1;
      padding-inline-end: 2rem;
      display: flex;
      justify-content: space-between;
      align-items: baseline;
    }
    .caption small,
    .utc-note {
      font-size: 0.6875rem;
      color: var(--sbb-color-4);
      font-variant-numeric: tabular-nums;
    }
    .utc-note {
      margin: -0.5rem 2rem -0.5rem 0;
      text-align: end;
    }
    .stop-type-title {
      display: flex;
      justify-content: space-between;
      align-items: center;
      min-height: 2.5rem;
    }
    .stop-type-title h4 {
      margin: 0;
    }
    .tri {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      font-size: 0.875rem;
    }
    // B: one strip under the Row.
    :host(.strip) {
      font-size: 0.875rem;
    }
    .cell {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .cell > span:first-child {
      font-size: 0.75rem;
      color: var(--sbb-color-4);
    }
    .cell .inputs {
      display: flex;
      align-items: center;
      gap: 0.25rem;
    }
    .strip input,
    .strip select {
      box-sizing: border-box;
      height: 2rem;
      padding-inline: 0.5rem;
      border: 1px solid var(--sbb-color-4);
      border-radius: 0.25rem;
      background: var(--sbb-background-color-1);
      color: inherit;
      font: inherit;
      font-variant-numeric: tabular-nums;
    }
    .strip input.time {
      width: 6rem;
    }
    .strip button.plain {
      width: 1.5rem;
      height: 2rem;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    .day {
      min-width: 5.5rem;
      font-size: 0.75rem;
      color: var(--sbb-color-4);
    }
    .separator {
      align-self: stretch;
      width: 1px;
      background: var(--sbb-background-color-4);
    }
  `,
  host: { '[class.strip]': "variant() === 'B'" },
  template: `
    @let sp = servicePoint();
    @if (part() === 'times') {
      <p class="utc-note">Times are written in UTC</p>
      @for (item of fields; track item.field) {
        @let utc = sp.times[item.field];
        <div class="lyne">
          <p class="caption">
            <span>{{ item.label }}</span>
            <small>{{ utc }}</small>
          </p>
          <sbb-form-field size="s">
            <label>Date</label>
            <sbb-date-input
              [disabled]="blocked(item.field)"
              [valueAsDate]="dates()[item.field]"
              (change)="setLyneDate(item.field, $event)"
            />
            <sbb-datepicker-toggle />
            <sbb-datepicker />
          </sbb-form-field>
          <sbb-form-field size="s">
            <label [for]="'time-' + item.field">Time</label>
            <input
              [id]="'time-' + item.field"
              placeholder="HH:mm:ss"
              inputmode="numeric"
              [disabled]="blocked(item.field)"
              [value]="time(utc)"
              (change)="setTime(item.field, $event)"
            />
          </sbb-form-field>
          <sbb-mini-button
            icon-name="cross-small"
            [attr.aria-label]="'Clear ' + item.label"
            [disabled]="!utc"
            (click)="clear(item.field)"
          />
        </div>
      }
    } @else {
    <sbb-radio-button-group
      orientation="horizontal"
      size="s"
      aria-label="Stop, skip or pass"
      [value]="sp.stopSkipPass ?? null"
      (change)="stopSkipPassChange.emit(stopSkipPassValue($event))"
    >
      @for (option of stopSkipPass; track option) {
        <sbb-radio-button [value]="option">{{ m().terms.stopSkipPass[option] }}</sbb-radio-button>
      }
    </sbb-radio-button-group>
    <div class="stop-type-title">
      <h4>Stop type</h4>
      @if (sp.stopSkipPass === 'Stopping_Point') {
        @if (sp.stopType) {
          <sbb-secondary-button
            size="s"
            icon-name="trash-small"
            (click)="stopTypeChange.emit(undefined)"
          >
            Remove
          </sbb-secondary-button>
        } @else {
          <sbb-secondary-button size="s" icon-name="plus-small" (click)="addStopType()">
            Add
          </sbb-secondary-button>
        }
      }
    </div>
    @if (sp.stopSkipPass !== 'Stopping_Point') {
      <p class="note">Only a stop has a Stop type.</p>
    } @else if (sp.stopType) {
      @let stopType = sp.stopType;
      @switch (variant()) {
        @case ('C') {
          <sbb-form-field size="s">
            <label for="stop-activity">Activity</label>
            <input
              id="stop-activity"
              [value]="activityText(stopType.activity)"
              (change)="typedActivity($event)"
            />
            <sbb-autocomplete>
              @for (activity of activities(); track activity.code) {
                <sbb-option
                  [value]="activityText(activity.code)"
                  (optionSelected)="patch({ activity: activity.code })"
                >
                  {{ activityText(activity.code) }}
                </sbb-option>
              }
            </sbb-autocomplete>
            <sbb-hint>Type a code or a word.</sbb-hint>
          </sbb-form-field>
        }
        @case ('B') {
          <label class="cell">
            <span>Stop type</span>
            <select [value]="stopType.activity" (change)="patch({ activity: value($event) })">
              @for (activity of activities(); track activity.code) {
                <option [value]="activity.code" [selected]="activity.code === stopType.activity">
                  {{ activityText(activity.code) }}
                </option>
              }
            </select>
          </label>
        }
        @default {
          <sbb-form-field size="s">
            <label for="stop-activity">Activity</label>
            <select id="stop-activity" (change)="patch({ activity: value($event) })">
              @for (activity of activities(); track activity.code) {
                <option [value]="activity.code" [selected]="activity.code === stopType.activity">
                  {{ activityText(activity.code) }}
                </option>
              }
            </select>
          </sbb-form-field>
        }
      }
      @for (flag of flags; track flag.name) {
        @if (variant() === 'B') {
          <label class="cell">
            <span>{{ flag.label }}</span>
            <select (change)="patchFlag(flag.name, value($event))">
              @for (option of triStates; track option.value) {
                <option
                  [value]="option.value"
                  [selected]="option.value === triState(stopType[flag.name])"
                >
                  {{ option.label }}
                </option>
              }
            </select>
          </label>
        } @else {
          <div class="tri">
            <span>{{ flag.label }}</span>
            <sbb-radio-button-group
              orientation="horizontal"
              size="s"
              [attr.aria-label]="flag.label"
              [value]="triState(stopType[flag.name])"
              (change)="patchFlag(flag.name, value($event))"
            >
              @for (option of triStates; track option.value) {
                <sbb-radio-button [value]="option.value">{{ option.label }}</sbb-radio-button>
              }
            </sbb-radio-button-group>
          </div>
        }
      }
    }
    }
  `,
})
export class PrototypeTimesForm {
  readonly servicePoint = input.required<ServicePoint>();
  /** The date a new time starts with, as `YYYY-MM-DD`. */
  readonly defaultDate = input.required<string>();

  /** Which tab of the sidebar this is. */
  readonly part = input<'times' | 'type'>('times');

  readonly stopSkipPassChange = output<StopSkipPass>();
  readonly timeChange = output<TimeChange>();
  readonly stopTypeChange = output<StopType | undefined>();

  protected readonly variant = (): string => 'C';
  protected readonly m = injectMessages();
  protected readonly stopSkipPass = STOP_SKIP_PASS;

  protected stopSkipPassValue(event: Event): StopSkipPass {
    return (event.target as HTMLInputElement).value as StopSkipPass;
  }
  protected readonly fields = TIME_FIELDS;
  protected readonly zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  protected readonly flags = [
    { name: 'mandatoryStop', label: 'Mandatory stop' },
    { name: 'plannedStop', label: 'Planned stop' },
  ] as const;
  protected readonly triStates: readonly { readonly value: TriState; readonly label: string }[] = [
    { value: 'unset', label: 'Not stated' },
    { value: 'true', label: 'Yes' },
    { value: 'false', label: 'No' },
  ];

  /** The standard codes, and the code of the file when it is not one of them. */
  protected readonly activities = computed(() => {
    const code = this.servicePoint().stopType?.activity;
    return code === undefined || activityLabel(code) !== undefined
      ? ACTIVITIES
      : [{ code, label: '' }, ...ACTIVITIES];
  });

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  /** A Planned departure time needs a Departure time. */
  protected blocked(field: TimeField): boolean {
    return field === 'plannedDeparture' && !this.servicePoint().times.departure;
  }

  protected date(utc: string | undefined): string {
    return localDate(utc) ?? '';
  }

  protected time(utc: string | undefined): string {
    return utc ? formatTime(utc) : '';
  }

  protected dateTime(utc: string | undefined): string {
    return utc ? `${this.date(utc)}T${this.time(utc)}` : '';
  }

  protected day(utc: string | undefined): string {
    return utc ? formatDate(localDate(utc)).replace(/ \d{4}$/, '') : '';
  }

  /** One Date per time, the same object until the Service Point changes, so typing is not reset. */
  protected readonly dates = computed(() => {
    const times = this.servicePoint().times;
    return {
      arrival: this.local(times.arrival),
      plannedArrival: this.local(times.plannedArrival),
      departure: this.local(times.departure),
      plannedDeparture: this.local(times.plannedDeparture),
    };
  });

  /** The time as a Date, which the lyne inputs show in the browser's time zone. */
  protected local(utc: string | undefined): Date | null {
    return utc ? new Date(utc) : null;
  }

  protected seconds(utc: string | undefined): string {
    return utc ? String(new Date(utc).getSeconds()) : '';
  }

  /** A new date keeps the time of day. A time without a date before starts at midnight. */
  protected setLyneDate(field: TimeField, event: Event): void {
    const picked = (event.target as unknown as { valueAsDate: Date | null }).valueAsDate;
    if (!picked) {
      return;
    }
    const next = this.local(this.servicePoint().times[field]) ?? new Date(picked);
    if (!this.servicePoint().times[field]) {
      next.setHours(0, 0, 0, 0);
    }
    next.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
    this.write(field, next);
  }

  /** The lyne time input knows hours and minutes. The seconds stay as they are. */
  protected setLyneTime(field: TimeField, event: Event): void {
    const target = event.target as unknown as { valueAsDate: Date | null; value: string };
    const picked = target.valueAsDate;
    if (!picked) {
      if (!target.value.trim()) {
        this.clear(field);
      }
      return;
    }
    const next =
      this.local(this.servicePoint().times[field]) ?? new Date(`${this.defaultDate()}T00:00:00`);
    next.setHours(picked.getHours(), picked.getMinutes());
    this.write(field, next);
  }

  protected setSeconds(field: TimeField, event: Event): void {
    const next = this.local(this.servicePoint().times[field]);
    const seconds = Number(this.value(event));
    if (next && Number.isInteger(seconds) && seconds >= 0 && seconds < 60) {
      next.setSeconds(seconds);
      this.write(field, next);
    }
  }

  private write(field: TimeField, date: Date): void {
    if (!Number.isNaN(date.getTime())) {
      this.timeChange.emit({ field, value: `${date.toISOString().slice(0, 19)}Z` });
    }
  }

  protected clear(field: TimeField): void {
    this.timeChange.emit({ field, value: undefined });
  }

  protected setDateTime(field: TimeField, event: Event): void {
    const [date, time] = this.value(event).split('T');
    this.emit(field, date, time, event);
  }

  /** Keeps the date the time has, or starts with the default date. */
  protected setTime(field: TimeField, event: Event): void {
    const current = this.servicePoint().times[field];
    this.emit(field, localDate(current) ?? this.defaultDate(), this.value(event), event);
  }

  protected setDate(field: TimeField, event: Event): void {
    const current = this.servicePoint().times[field];
    this.emit(field, this.value(event), current ? formatTime(current) : '00:00:00', event);
  }

  protected shiftDay(field: TimeField, days: number): void {
    const current = this.servicePoint().times[field];
    if (current) {
      const shifted = new Date(new Date(current).getTime() + days * 86_400_000);
      this.timeChange.emit({ field, value: `${shifted.toISOString().slice(0, 19)}Z` });
    }
  }

  /** An empty input clears the time. Text that is no time goes back to what the file has. */
  private emit(field: TimeField, date: string, time: string | undefined, event: Event): void {
    if (!date || !time?.trim()) {
      this.clear(field);
      return;
    }
    const value = toUtc(date, time);
    if (value) {
      this.timeChange.emit({ field, value });
    } else {
      (event.target as HTMLInputElement).value = this.time(this.servicePoint().times[field]);
    }
  }

  protected activityText(code: string): string {
    const label = activityLabel(code);
    return label ? `${code} · ${label}` : code;
  }

  protected addStopType(): void {
    this.stopTypeChange.emit({ activity: '0001' });
  }

  protected patch(change: Partial<StopType>): void {
    const stopType = this.servicePoint().stopType;
    if (stopType) {
      this.stopTypeChange.emit({ ...stopType, ...change });
    }
  }

  protected patchFlag(name: 'mandatoryStop' | 'plannedStop', value: string): void {
    this.patch({ [name]: value === 'unset' ? undefined : value === 'true' });
  }

  /** A typed code, with or without its label, sets the activity. */
  protected typedActivity(event: Event): void {
    const code = this.value(event).split('·')[0].trim();
    if (/^(\d{4}|[A-Z]{2}\d{2})$/.test(code)) {
      this.patch({ activity: code });
    }
  }

  protected triState(value: boolean | undefined): TriState {
    return value === undefined ? 'unset' : value ? 'true' : 'false';
  }
}
