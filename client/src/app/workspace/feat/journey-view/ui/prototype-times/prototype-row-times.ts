// PROTOTYPE (#142): the times of a Service Point in its Row, in three variants. Every variant
// stacks the arrival on top of the departure. Throwaway.
import { Component, computed, input } from '@angular/core';
import { prototypeVariant } from '../../../../../shared/util';
import { delta, formatTime, type ServicePoint } from '../../../../domain';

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
    .dim {
      font-weight: 300;
      color: color-mix(in srgb, var(--sbb-color-4) 75%, var(--sbb-background-color-1));
    }
    // The first line is the arrival and the second the departure, also when one is missing.
    .stack {
      display: grid;
      grid-template-rows: 1.25rem 1.25rem;
      justify-content: end;
      column-gap: 0.5rem;
      font-size: 1rem;
      text-align: end;
    }
    .departure {
      font-weight: bold;
    }
    // A: the planned time beside the time, only when it differs.
    .a {
      grid-template-columns: 4rem 5rem;
    }
    .a .planned {
      font-size: 0.8125rem;
    }
    // B: a planned column and a time column under a header, the planned time always shown.
    .b {
      grid-template-columns: 5.5rem 5.5rem;
      column-gap: 0;
    }
    .b .differs {
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
    // C: no planned time, small seconds, and how far the time is from the planned one.
    .c {
      grid-template-columns: 5rem 3.25rem;
      column-gap: 0.25rem;
    }
    .c small {
      font-size: 0.75rem;
      font-weight: 300;
    }
    .c .delta {
      justify-self: start;
      align-self: center;
      padding: 0 0.25rem;
      border-radius: 0.25rem;
      background: var(--sbb-background-color-4);
      font-size: 0.75rem;
      line-height: 1rem;
    }
  `,
  template: `
    @let t = servicePoint().times;
    @switch (variant()) {
      @case ('A') {
        <div class="stack a">
          <span class="planned dim">{{ plannedBeside(t.arrival, t.plannedArrival) }}</span>
          <span>{{ time(t.arrival) }}</span>
          <span class="planned dim">{{ plannedBeside(t.departure, t.plannedDeparture) }}</span>
          <span class="departure">{{ time(t.departure) }}</span>
        </div>
      }
      @case ('B') {
        <div class="stack b">
          <span class="dim">{{ time(t.plannedArrival) }}</span>
          <span [class.differs]="differs(t.arrival, t.plannedArrival)">{{ time(t.arrival) }}</span>
          <span class="dim">{{ time(t.plannedDeparture) }}</span>
          <span class="departure" [class.differs]="differs(t.departure, t.plannedDeparture)">{{
            time(t.departure)
          }}</span>
        </div>
      }
      @default {
        <div class="stack c">
          @for (part of single(); track part.departure) {
            <span [class.departure]="part.departure" [class.dim]="part.plannedOnly"
              >{{ part.minutes }}<small>{{ part.seconds }}</small></span
            >
            <span [class.delta]="part.delta">{{ part.delta }}</span>
          }
        </div>
      }
    }
  `,
})
export class PrototypeRowTimes {
  readonly servicePoint = input.required<ServicePoint>();
  readonly context = input<TimeContext>();

  protected readonly variant = prototypeVariant;

  /** C shows the time, or in grey the planned one when the file has no time. */
  protected readonly single = computed(() => {
    const t = this.servicePoint().times;
    const pairs = [
      { departure: false, plain: t.arrival, planned: t.plannedArrival },
      { departure: true, plain: t.departure, planned: t.plannedDeparture },
    ];
    return pairs.map(({ departure, plain, planned }) => {
      const shown = plain ?? planned;
      return {
        departure,
        plannedOnly: !plain && !!planned,
        minutes: shown ? formatTime(shown, false) : '',
        seconds: shown ? `:${formatTime(shown).slice(-2)}` : '',
        delta: delta(plain, planned),
      };
    });
  });

  protected time(utc: string | undefined): string {
    return formatTime(utc);
  }

  protected differs(plain: string | undefined, planned: string | undefined): boolean {
    return !!plain && !!planned && plain !== planned;
  }

  /** A shows the planned time only when it says something the time does not. */
  protected plannedBeside(plain: string | undefined, planned: string | undefined): string {
    return planned && planned !== plain ? formatTime(planned) : '';
  }
}
