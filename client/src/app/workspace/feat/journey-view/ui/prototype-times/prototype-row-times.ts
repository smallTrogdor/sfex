// PROTOTYPE (#142): the times of a Service Point in its Row, in three variants. Throwaway.
import { Component, computed, input } from '@angular/core';
import { prototypeVariant } from '../../../../../shared/util';
import { activityLabel, delta, formatTime, type ServicePoint } from '../../../../domain';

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
      line-height: 1.2;
      white-space: nowrap;
    }
    .dim {
      font-weight: 300;
      color: color-mix(in srgb, var(--sbb-color-4) 75%, var(--sbb-background-color-1));
    }
    // A: the das_client column, arrival above departure, the planned time beside it when it differs.
    .a {
      display: grid;
      grid-template-columns: 5rem 5rem;
      column-gap: 0.5rem;
      width: 10.5rem;
      font-size: 1rem;
      text-align: end;
    }
    .a .departure {
      font-weight: bold;
    }
    .a .planned {
      font-size: 0.8125rem;
      align-self: center;
    }
    // B: one column per time, under a header.
    .b {
      display: grid;
      grid-template-columns: repeat(4, 5.5rem);
      width: 22rem;
      font-size: 1rem;
      text-align: end;
    }
    .b .differs {
      font-weight: bold;
    }
    .b sup {
      font-size: 0.6875rem;
      color: var(--sbb-color-4);
    }
    // C: one line, minutes large, seconds small, and how far the time is from the planned one.
    .c {
      display: flex;
      flex-direction: column;
      align-items: end;
      min-width: 12rem;
      font-size: 1.0625rem;
    }
    .c .top {
      font-size: 0.75rem;
    }
    .c .line {
      display: flex;
      align-items: baseline;
      gap: 0.75rem;
    }
    .c small {
      font-size: 0.75rem;
    }
    .c .label {
      padding-inline-end: 0.25rem;
      font-size: 0.6875rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .c .delta {
      margin-inline-start: 0.25rem;
      padding: 0 0.25rem;
      border-radius: 0.25rem;
      background: var(--sbb-background-color-4);
      font-size: 0.75rem;
    }
    .c .departure {
      font-weight: bold;
    }
  `,
  template: `
    @let t = servicePoint().times;
    @switch (variant()) {
      @case ('A') {
        <div class="a">
          <span class="planned dim">{{ plannedBeside(t.arrival, t.plannedArrival) }}</span>
          <span>{{ time(t.arrival) }}</span>
          <span class="planned dim">{{ plannedBeside(t.departure, t.plannedDeparture) }}</span>
          <span class="departure">{{ time(t.departure) }}</span>
        </div>
      }
      @case ('B') {
        <div class="b">
          <span class="dim">{{ time(t.plannedArrival) }}</span>
          <span [class.differs]="differs(t.arrival, t.plannedArrival)">{{ time(t.arrival) }}</span>
          <span class="dim">{{ time(t.plannedDeparture) }}</span>
          <span [class.differs]="differs(t.departure, t.plannedDeparture)">
            {{ time(t.departure) }}
            @if (context()?.dayOffset; as days) {
              <sup>+{{ days }}</sup>
            }
          </span>
        </div>
      }
      @default {
        <div class="c">
          <span class="top dim">
            {{ context()?.dateChange }}
            @if (context()?.dateChange && stopTypeText()) {
              ·
            }
            {{ stopTypeText() }}
          </span>
          <span class="line">
            @for (part of single(); track part.label) {
              <span [class.departure]="part.departure">
                <span class="label dim">{{ part.label }}</span
                >{{ part.minutes }}<small class="dim">{{ part.seconds }}</small>
                @if (part.delta) {
                  <span class="delta">{{ part.delta }}</span>
                }
              </span>
            }
          </span>
        </div>
      }
    }
  `,
})
export class PrototypeRowTimes {
  readonly servicePoint = input.required<ServicePoint>();
  readonly context = input<TimeContext>();

  protected readonly variant = prototypeVariant;

  protected readonly stopTypeText = computed(() => {
    const stopType = this.servicePoint().stopType;
    if (!stopType) {
      return '';
    }
    const optional = stopType.mandatoryStop === false ? ' · optional' : '';
    return `${activityLabel(stopType.activity) ?? stopType.activity}${optional}`;
  });

  /** C shows the plain time, or the planned one when the file has no plain time. */
  protected readonly single = computed(() => {
    const t = this.servicePoint().times;
    const pairs = [
      { label: 'arr', plain: t.arrival, planned: t.plannedArrival },
      { label: 'dep', plain: t.departure, planned: t.plannedDeparture },
    ];
    return pairs.flatMap(({ label, plain, planned }) => {
      const shown = plain ?? planned;
      return shown
        ? [
            {
              label: plain ? label : `${label} planned`,
              departure: label === 'dep',
              minutes: formatTime(shown, false),
              seconds: `:${formatTime(shown).slice(-2)}`,
              delta: delta(plain, planned),
            },
          ]
        : [];
    });
  });

  protected time(utc: string | undefined): string {
    return formatTime(utc);
  }

  protected differs(plain: string | undefined, planned: string | undefined): boolean {
    return !!plain && !!planned && plain !== planned;
  }

  /** A shows the planned time only when it says something the plain time does not. */
  protected plannedBeside(plain: string | undefined, planned: string | undefined): string {
    return planned && planned !== plain ? formatTime(planned) : '';
  }
}
