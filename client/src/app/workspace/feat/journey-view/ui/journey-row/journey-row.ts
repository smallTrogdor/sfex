import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { SbbChipLabel } from '@sbb-esta/lyne-angular/chip-label';
import type { JourneyPoint } from '../../../../domain';
import { injectMessages } from '../../../../util';
import { PrototypeRowTimes, type TimeContext } from '../prototype-times';

/** The found border blinks once over 600 ms, stays for 300 ms, then fades out over 960 ms. */
const FOUND_BLINK_MS = 600 + 300 + 960;
const FOUND_BLINK: Keyframe[] = [
  { opacity: 1, offset: 0 },
  { opacity: 0, offset: 300 / FOUND_BLINK_MS },
  { opacity: 1, offset: 600 / FOUND_BLINK_MS },
  { opacity: 1, offset: 900 / FOUND_BLINK_MS },
  { opacity: 0, offset: 1 },
];

/**
 * The Row of one JourneyPoint in the Journey view, after a row of the das_client journey table.
 * Its columns are the Kilometre reference, the Journey pearl chain, the main text, the stop, skip
 * or pass chip, and the Signal name. A Service Point Row is 64 px high, a Signal Row 44 px.
 */
@Component({
  imports: [PrototypeRowTimes, SbbChipLabel],
  selector: 'app-journey-row',
  styles: `
    :host {
      display: block;
      position: relative;
    }
    .row {
      --row-background: transparent;
      position: relative;
      box-sizing: border-box;
      display: grid;
      // The chip and the Signal name share the last track. A Row has one of them at most.
      grid-template-columns: 4rem var(--times-width, 10.5rem) 3rem minmax(0, 1fr) auto;
      align-items: center;
      column-gap: 0.75rem;
      height: 44px;
      padding-inline: 0 1rem;
      border-bottom: 1px solid var(--sbb-background-color-4);
      background: var(--row-background);
      font-size: 1.125rem;
      transition: background-color 0.15s;
    }
    // The text of a Service Point Row sits at the bottom of the Row.
    .row.servicePoint {
      height: 64px;
      align-items: end;

      > :not(.journey-pearl-chain) {
        margin-bottom: 0.5rem;
      }
    }
    .row:hover {
      --row-background: var(--sbb-background-color-2);
    }
    .row.selected {
      --row-background: var(--sbb-background-color-4);
    }
    // The button covers the Row. Its text is the accessible name.
    button {
      position: absolute;
      inset: 0;
      z-index: 1;
      margin: 0;
      border: 0;
      background: transparent;
      color: transparent;
      font-size: 0;
      cursor: pointer;
    }
    button:focus-visible {
      outline: var(--sbb-focus-outline-color) solid var(--sbb-focus-outline-width);
      outline-offset: calc(-1 * var(--sbb-focus-outline-width));
    }
    .found-ring {
      position: absolute;
      inset: 0;
      border: var(--sbb-border-width-2x) solid var(--sbb-color-primary);
      pointer-events: none;
      opacity: 0;
    }
    .kilometres {
      display: flex;
      flex-direction: column;
      justify-content: center;
      height: 2rem;
      font-size: 0.8125rem;
      font-weight: 300;
      line-height: 1;
      font-variant-numeric: tabular-nums;
      text-align: end;
      color: var(--sbb-color-4);
    }
    // The line covers the 1 px line under the Row too, so the Journey pearl chain has no break.
    .journey-pearl-chain {
      position: relative;
      align-self: stretch;
    }
    .journey-pearl-chain::before {
      content: '';
      position: absolute;
      inset: 0 auto -1px calc(50% - 1px);
      width: 2px;
      background: currentcolor;
    }
    // The circle of a stop sits level with the name.
    .stop-circle {
      position: absolute;
      left: calc(50% - 7px);
      bottom: calc(0.5rem + 1rem - 7px);
      box-sizing: border-box;
      width: 14px;
      height: 14px;
      border: 2px solid currentcolor;
      border-radius: 50%;
      background: currentcolor;
    }
    // A hollow circle hides the line behind it. A Row has no background of its own, so the
    // circle takes that of the list, under the background of a hovered or selected Row.
    .stop-circle.skipped {
      background: linear-gradient(var(--row-background) 0 0) var(--sbb-background-color-1);
    }
    .main {
      min-width: 0;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .name {
      font-size: 1.25rem;
      font-weight: bold;
      line-height: 2rem;
    }
    .abbreviation {
      padding-inline-start: 1.25rem;
      font-weight: 300;
      color: color-mix(in srgb, var(--sbb-color-4) 75%, var(--sbb-background-color-1));
    }
    .no-function {
      color: var(--sbb-color-4);
      font-style: italic;
    }
    .stop-skip-pass {
      display: flex;
      align-items: center;
      height: 2rem;
    }
    // The Signal name ends 7 rem before the right edge of the Row: 6 rem and the padding of the Row.
    .signal-name {
      margin-inline-end: 6rem;
    }
  `,
  template: `
    @let point = journeyPoint();
    <div class="row" [class]="point.kind" [class.selected]="selected()">
      <button type="button" (click)="selectRow.emit()" (keydown.delete)="requestDelete($event)">
        {{ m().journeyView.edit(label()) }}
      </button>
      <span class="kilometres" [attr.aria-label]="kilometresLabel()">
        @for (value of kilometres(); track $index) {
          <span>{{ value }}</span>
        }
      </span>
      @if (point.kind === 'servicePoint') {
        <app-prototype-row-times [servicePoint]="point" />
      } @else {
        <span></span>
      }
      <span class="journey-pearl-chain" aria-hidden="true">
        @if (stopCircle(); as circle) {
          <span class="stop-circle" [class.skipped]="circle === 'skipped'"></span>
        }
      </span>
      @if (point.kind === 'servicePoint') {
        <span class="main name">
          <span>{{ label() }}</span>
          @if (point.name && point.abbreviation) {
            <span class="abbreviation">{{ point.abbreviation }}</span>
          }
        </span>
        <span class="stop-skip-pass">
          @if (stopSkipPass(); as instruction) {
            <sbb-chip-label size="xxs" color="white">{{ instruction }}</sbb-chip-label>
          }
        </span>
      } @else {
        <span class="main" [class.no-function]="!functions()">{{
          functions() || m().journeyView.noSignalFunction
        }}</span>
        <span class="signal-name">{{ point.signalName }}</span>
      }
    </div>
    <span #foundRing class="found-ring" aria-hidden="true"></span>
  `,
})
export class JourneyRow {
  readonly journeyPoint = input.required<JourneyPoint>();
  readonly selected = input(false);
  /** PROTOTYPE (#142). */
  readonly timeContext = input<TimeContext>();
  /** The search result the user jumped to. Its border blinks when it becomes found. */
  readonly found = input(false);
  readonly selectRow = output();
  /** The user pressed the Delete key on the focused Row. */
  readonly deleteRow = output();

  protected readonly m = injectMessages();
  private readonly foundRing = viewChild.required<ElementRef<HTMLElement>>('foundRing');

  constructor() {
    afterRenderEffect(() => {
      if (this.found()) {
        this.foundRing().nativeElement.animate(FOUND_BLINK, FOUND_BLINK_MS);
      }
    });
  }

  protected requestDelete(event: Event): void {
    event.preventDefault();
    this.deleteRow.emit();
  }

  protected readonly label = computed(() =>
    journeyPointLabel(this.journeyPoint(), this.m().journeyView.noSignalName),
  );
  /** The Kilometre references with one decimal, as das_client shows them. The file keeps more. */
  protected readonly kilometres = computed(() =>
    this.journeyPoint().kilometreReferences.map((value) => value.toFixed(1)),
  );
  protected readonly kilometresLabel = computed(() => {
    const values = this.kilometres();
    return values.length > 0 ? this.m().journeyView.kilometres(values) : null;
  });
  /** The circle on the Journey pearl chain: where the train stops, or skips a stop. */
  protected readonly stopCircle = computed(() => {
    const point = this.journeyPoint();
    switch (point.kind === 'servicePoint' ? point.stopSkipPass : undefined) {
      case 'Stopping_Point':
        return 'stop';
      case 'Skipped_Stopping_Point':
        return 'skipped';
      default:
        return undefined;
    }
  });
  /** The stop, skip or pass instruction of a Service Point. An unknown value shows as it is in the file. */
  protected readonly stopSkipPass = computed(() => {
    const point = this.journeyPoint();
    const labels: Readonly<Partial<Record<string, string>>> = this.m().terms.stopSkipPass;
    return point.kind === 'servicePoint' && point.stopSkipPass
      ? (labels[point.stopSkipPass] ?? point.stopSkipPass)
      : undefined;
  });
  /** The functions of a Signal joined with a slash, as das_client writes them. */
  protected readonly functions = computed(() => {
    const point = this.journeyPoint();
    const names = this.m().terms.signalFunctions;
    return point.kind === 'signal'
      ? point.functions.map((value) => names[value] ?? value).join(' / ')
      : '';
  });
}

/**
 * What the user calls a JourneyPoint: its name, or a stand-in when the name is missing. The
 * stand-in of a Signal is `noSignalName`, in the language of the user interface.
 */
export function journeyPointLabel(point: JourneyPoint, noSignalName: string): string {
  return point.kind === 'servicePoint'
    ? (point.name ?? point.abbreviation ?? point.timingPointId)
    : (point.signalName ?? noSignalName);
}
