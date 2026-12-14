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
import { prototypeVariant } from '../../../../../shared/util';
import type { JourneyPoint } from '../../../../domain';
import { injectMessages } from '../../../../util';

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
 * PROTOTYPE: the row of one JourneyPoint in the Journey view, laid out as a row of the das_client
 * table. A Service Point row is 64 px high, a Signal row 44 px.
 */
@Component({
  imports: [SbbChipLabel],
  selector: 'app-journey-card',
  styles: `
    :host {
      display: block;
      position: relative;
    }
    .found-ring {
      position: absolute;
      inset: 0;
      border: var(--sbb-border-width-2x) solid var(--sbb-color-primary);
      pointer-events: none;
      opacity: 0;
    }
    .row {
      position: relative;
      display: grid;
      grid-template-columns: 4.5rem 3rem minmax(0, 1fr) auto auto;
      align-items: center;
      column-gap: 0.75rem;
      height: 44px;
      padding-inline: 1rem;
      border-bottom: 1px solid var(--sbb-background-color-4);
      background: var(--sbb-background-color-1);
      font-size: 1.125rem;
    }
    .row.servicePoint {
      height: 64px;
      align-items: end;
      padding-bottom: 0.5rem;
    }
    .row:hover {
      background: var(--sbb-background-color-2);
    }
    .row.selected {
      background: var(--sbb-background-color-4);
    }
    /* A transparent button over the row. */
    .hit {
      position: absolute;
      inset: 0;
      z-index: 1;
      border: 0;
      background: transparent;
      color: transparent;
      font-size: 0;
      cursor: pointer;
    }
    .hit:focus-visible {
      outline: var(--sbb-focus-outline-color) solid var(--sbb-focus-outline-width);
      outline-offset: -2px;
    }
    .kilometres {
      display: flex;
      flex-direction: column;
      justify-content: center;
      min-height: 2rem;
      line-height: 1.1;
      font-variant-numeric: tabular-nums;
    }
    /* The route line runs through every row. */
    .route {
      align-self: stretch;
      position: relative;
    }
    .row.servicePoint .route {
      margin-bottom: -0.5rem;
    }
    .route::before {
      content: '';
      position: absolute;
      inset: 0 auto -1px calc(50% - 1px);
      width: 2px;
      background: var(--sbb-color-1);
    }
    .circle {
      position: absolute;
      left: calc(50% - 7px);
      bottom: 1rem;
      width: 14px;
      height: 14px;
      box-sizing: border-box;
      border: 2px solid var(--sbb-color-1);
      border-radius: 50%;
      background: var(--sbb-color-1);
    }
    .circle.Skipped_Stopping_Point {
      background: var(--sbb-background-color-1);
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
    .abbreviation,
    .signal-name.inline {
      font-weight: 300;
      color: color-mix(in srgb, var(--sbb-color-4) 75%, var(--sbb-background-color-1));
    }
    /* Variant A has room in place of the dot. */
    .row:not(.dotted) .abbreviation {
      padding-inline-start: 1.25rem;
    }
    .row.dotted .abbreviation::before {
      content: ' · ';
    }
    .empty {
      color: var(--sbb-color-4);
      font-style: italic;
    }
    .chip {
      display: flex;
      align-items: center;
      height: 2rem;
    }
    .signal-name {
      padding-inline-end: 7rem;
    }
    /* Variant B: the Signal name follows the SignalFunctions, as the abbreviation follows a name. */
    .signal-name.inline {
      padding-inline: 2.5rem 0;
      font-size: 1.25rem;
      font-style: normal;
    }
  `,
  template: `
    @let r = journeyPoint();
    <div
      class="row"
      [class]="r.kind"
      [class.selected]="selected()"
      [class.dotted]="variant() === 'B'"
    >
      <button
        type="button"
        class="hit"
        (click)="selectCard.emit()"
        (keydown.delete)="requestDelete($event)"
      >
        {{ m().journeyView.edit(label()) }}
      </button>
      <span class="kilometres" [attr.aria-label]="kilometresLabel()">
        @for (value of kilometres(); track $index) {
          <span>{{ value }}</span>
        }
      </span>
      <span class="route" aria-hidden="true">
        @if (r.kind === 'servicePoint' && r.stopSkipPass && r.stopSkipPass !== 'Passing_Point') {
          <span class="circle" [class]="r.stopSkipPass"></span>
        }
      </span>
      @if (r.kind === 'servicePoint') {
        <span class="main name">
          {{ label() }}
          @if (r.abbreviation && r.abbreviation !== label()) {
            <span class="abbreviation">{{ r.abbreviation }}</span>
          }
        </span>
        <span class="chip">
          @if (stop(); as stop) {
            <sbb-chip-label size="xxs" color="white">{{ stop }}</sbb-chip-label>
          }
        </span>
        <span></span>
      } @else {
        <span class="main">
          <span [class.empty]="!functions()">{{ functions() || '(no SignalFunction)' }}</span>
          @if (variant() === 'B' && r.signalName) {
            <span class="signal-name inline">{{ r.signalName }}</span>
          }
        </span>
        <span></span>
        <span class="signal-name">{{ variant() === 'B' ? '' : r.signalName }}</span>
      }
    </div>
    <span #foundRing class="found-ring" aria-hidden="true"></span>
  `,
})
export class JourneyCard {
  readonly journeyPoint = input.required<JourneyPoint>();
  readonly selected = input(false);
  /** The search result the user jumped to. Its border blinks when it becomes found. */
  readonly found = input(false);
  readonly selectCard = output();
  /** The user pressed the Delete key on the focused card. */
  readonly deleteCard = output();

  protected readonly m = injectMessages();
  /** PROTOTYPE: the variant from `?variant=`. B shows the Signal name on the left. */
  protected readonly variant = prototypeVariant;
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
    this.deleteCard.emit();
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
  /** An unknown value shows as it is in the file. */
  protected readonly stop = computed(() => {
    const point = this.journeyPoint();
    const labels: Readonly<Partial<Record<string, string>>> = this.m().terms.stopSkipPass;
    return point.kind === 'servicePoint' && point.stopSkipPass
      ? (labels[point.stopSkipPass] ?? point.stopSkipPass)
      : '';
  });
  /** The SignalFunctions joined with a slash, as das_client shows them. */
  protected readonly functions = computed(() => {
    const point = this.journeyPoint();
    const names: Readonly<Partial<Record<string, string>>> = this.m().terms.signalFunctions;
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
