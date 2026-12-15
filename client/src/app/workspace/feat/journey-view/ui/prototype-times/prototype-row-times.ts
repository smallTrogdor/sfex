// PROTOTYPE (#142): the times of a Service Point in its Row. The arrival is on top of the
// departure, each as `hh:mm:s`, with the difference to the planned time as a chip. The three
// variants now share this Row and differ in the edit form only. Throwaway.
import { Component, computed, input } from '@angular/core';
import { delta, formatRowTime, type ServicePoint } from '../../../../domain';

/** What the Journey view knows about the date of a Row. */
export interface TimeContext {
  /** The date for reading, set on the first timed Row and where the date changes. */
  readonly dateChange?: string;
  /** Whole days after the first timed Row of the Journey. */
  readonly dayOffset: number;
  /** The date a new time of this Row starts with, as `YYYY-MM-DD`. */
  readonly defaultDate: string;
}

@Component({
  selector: 'app-prototype-row-times',
  styles: `
    :host {
      display: block;
      font-variant-numeric: tabular-nums;
      line-height: 1.25rem;
      white-space: nowrap;
    }
    // The first line is the arrival and the second the departure, also when one is missing.
    .stack {
      display: grid;
      grid-template-columns: 4.5rem 3.25rem;
      grid-template-rows: 1.25rem 1.25rem;
      gap: 0.375rem 0.375rem;
      justify-content: end;
      font-size: 1rem;
      text-align: end;
    }
    // A time the file states only as planned.
    .planned-only {
      font-weight: 300;
      color: color-mix(in srgb, var(--sbb-color-4) 75%, var(--sbb-background-color-1));
    }
    // The chip keeps its own background and border on a hovered or selected Row.
    .delta {
      justify-self: start;
      align-self: center;
      padding: 0 0.25rem;
      border: 1px solid color-mix(in srgb, var(--sbb-color-4) 45%, transparent);
      border-radius: 0.25rem;
      background: var(--sbb-background-color-1);
      font-size: 0.75rem;
      line-height: 1rem;
    }
  `,
  template: `
    <div class="stack">
      @for (part of lines(); track part.departure) {
        <span [class.planned-only]="part.plannedOnly">{{ part.time }}</span>
        <span [class.delta]="part.delta">{{ part.delta }}</span>
      }
    </div>
  `,
})
export class PrototypeRowTimes {
  readonly servicePoint = input.required<ServicePoint>();
  readonly context = input<TimeContext>();

  /** Each line shows the time, or in grey the planned one when the file has no time. */
  protected readonly lines = computed(() => {
    const t = this.servicePoint().times;
    const pairs = [
      { departure: false, plain: t.arrival, planned: t.plannedArrival },
      { departure: true, plain: t.departure, planned: t.plannedDeparture },
    ];
    return pairs.map(({ departure, plain, planned }) => ({
      departure,
      plannedOnly: !plain && !!planned,
      time: formatRowTime(plain ?? planned),
      delta: delta(plain, planned),
    }));
  });
}
