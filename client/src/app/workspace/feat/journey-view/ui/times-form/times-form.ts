import { Component, computed, input, output } from '@angular/core';
import { SbbMiniButton } from '@sbb-esta/lyne-angular/button';
import { SbbDateInput } from '@sbb-esta/lyne-angular/date-input';
import { SbbDatepicker, SbbDatepickerToggle } from '@sbb-esta/lyne-angular/datepicker';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import {
  canSetTime,
  instantOf,
  localTimeAt,
  parseTimeOfDay,
  readLocalTime,
  type ServicePoint,
  type TimeField,
} from '../../../../domain';
import { browserTimeZone, injectMessages } from '../../../../util';

/** A time the user set, as an instant, or undefined to clear it. */
export interface TimeChange {
  readonly field: TimeField;
  readonly instant: number | undefined;
}

/** The four times in the order of the Times tab. */
const FIELDS: readonly TimeField[] = ['plannedArrival', 'arrival', 'plannedDeparture', 'departure'];

/**
 * The Times tab of a Service Point. Each time has a date and a time of day in the time zone of the
 * browser, and shows the UTC value the file holds above its fields. Each field emits on change.
 */
@Component({
  imports: [SbbDateInput, SbbDatepicker, SbbDatepickerToggle, SbbFormField, SbbMiniButton],
  selector: 'app-times-form',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .utc-note {
      margin: 0 2rem -0.5rem 0;
      font-size: 0.6875rem;
      text-align: end;
      color: var(--sbb-color-4);
    }
    .time {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 7rem 1.5rem;
      gap: 0.5rem;
      align-items: center;
    }
    sbb-form-field {
      --sbb-form-field-min-width: 0;
      --sbb-form-field-padding-inline: 0.5rem;
      width: 100%;
      min-width: 0;
    }
    // The UTC value ends where the time field ends.
    .caption {
      grid-column: 1 / -1;
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin: 0 0 -0.25rem;
      padding-inline-end: 2rem;
      font-size: 0.875rem;
    }
    .utc,
    .note {
      font-size: 0.6875rem;
      font-variant-numeric: tabular-nums;
      color: var(--sbb-color-4);
    }
    .note {
      grid-column: 1 / -1;
      margin: -0.25rem 0 0;
    }
  `,
  template: `
    @let form = m().timesForm;
    @let terms = m().terms.times;
    <p class="utc-note">{{ form.writtenInUtc }}</p>
    @for (field of fields; track field) {
      @let time = servicePoint().times[field];
      @let locked = isLocked(field);
      <div class="time" role="group" [attr.aria-labelledby]="'time-term-' + field">
        <p class="caption">
          <span [id]="'time-term-' + field">{{ terms[field] }}</span>
          <small class="utc">{{ time?.text }}</small>
        </p>
        <sbb-form-field size="s">
          <label [for]="'time-date-' + field">{{ form.date }}</label>
          <sbb-date-input
            [id]="'time-date-' + field"
            [disabled]="locked"
            [valueAsDate]="dates()[field]"
            (change)="changeDate(field, $event)"
          />
          <sbb-datepicker-toggle />
          <sbb-datepicker />
        </sbb-form-field>
        <sbb-form-field size="s">
          <label [for]="'time-of-day-' + field">{{ form.timeOfDay }}</label>
          <input
            [id]="'time-of-day-' + field"
            placeholder="HH:mm:ss"
            inputmode="numeric"
            [disabled]="locked"
            [value]="timeOfDay(field)"
            (change)="changeTimeOfDay(field, $event)"
          />
        </sbb-form-field>
        <sbb-mini-button
          icon-name="cross-small"
          [attr.aria-label]="form.clear(terms[field])"
          [disabled]="locked || time === undefined"
          (click)="clear(field)"
        />
        @if (locked) {
          <p class="note">{{ form.needsDeparture }}</p>
        }
      </div>
    }
  `,
})
export class TimesForm {
  readonly servicePoint = input.required<ServicePoint>();
  /** The date a new time starts on, as `YYYY-MM-DD` in the time zone of the browser. */
  readonly defaultDate = input.required<string>();

  readonly timeChange = output<TimeChange>();

  protected readonly m = injectMessages();
  protected readonly fields = FIELDS;
  private readonly timeZone = browserTimeZone();

  /**
   * The date of each time as the lyne date input takes it: midnight of that date in the browser's
   * time zone. The same objects until the times change, so that typing is not reset.
   */
  protected readonly dates = computed(() => {
    const times = this.servicePoint().times;
    const date = (field: TimeField) => {
      const local = readLocalTime(times[field], this.timeZone);
      return local ? new Date(`${local.date}T00:00:00`) : null;
    };
    return Object.fromEntries(FIELDS.map((field) => [field, date(field)])) as Record<
      TimeField,
      Date | null
    >;
  });

  /** A Planned departure time stays locked while the Service Point has no Departure time. */
  protected isLocked(field: TimeField): boolean {
    return !canSetTime(this.servicePoint().times, field);
  }

  /** The time of day as `HH:mm:ss`. Text that is no date and time shows as the file holds it. */
  protected timeOfDay(field: TimeField): string {
    const time = this.servicePoint().times[field];
    return readLocalTime(time, this.timeZone)?.timeOfDay ?? time?.text ?? '';
  }

  /** A new date keeps the time of day. A time that had no date and time starts at midnight. */
  protected changeDate(field: TimeField, event: Event): void {
    const target = event.target as unknown as { valueAsDate: Date | null };
    const picked = target.valueAsDate;
    if (!picked) {
      target.valueAsDate = this.dates()[field];
      return;
    }
    // The date input gives midnight of the picked date in the browser's time zone.
    const { date } = localTimeAt(picked.getTime(), this.timeZone);
    const current = readLocalTime(this.servicePoint().times[field], this.timeZone);
    this.emit(
      field,
      instantOf({ date, timeOfDay: current?.timeOfDay ?? '00:00:00' }, this.timeZone),
    );
  }

  /**
   * A new time of day keeps the date, or starts on the default date. An empty field clears the
   * time, and text that is no time of day gives way to the stored time again.
   */
  protected changeTimeOfDay(field: TimeField, event: Event): void {
    const target = event.target as HTMLInputElement;
    if (!target.value.trim()) {
      this.clear(field);
      return;
    }
    const timeOfDay = parseTimeOfDay(target.value);
    if (!timeOfDay) {
      target.value = this.timeOfDay(field);
      return;
    }
    const current = readLocalTime(this.servicePoint().times[field], this.timeZone);
    const date = current?.date ?? this.defaultDate();
    this.emit(field, instantOf({ date, timeOfDay }, this.timeZone));
  }

  protected clear(field: TimeField): void {
    this.emit(field, undefined);
  }

  /** Emits only a change. A file value that is no date and time counts as changed by any edit. */
  private emit(field: TimeField, instant: number | undefined): void {
    const current = this.servicePoint().times[field];
    const unchanged = instant === undefined ? current === undefined : current?.instant === instant;
    if (!unchanged) {
      this.timeChange.emit({ field, instant });
    }
  }
}
