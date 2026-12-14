import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { SbbCard, SbbCardButton } from '@sbb-esta/lyne-angular/card';
import { SbbChipLabel } from '@sbb-esta/lyne-angular/chip-label';
import { prototypeVariant } from '../../../../../shared/util';
import { stopSkipPassLabel, type JourneyPoint } from '../../../../domain';

/** The found border blinks once over 600 ms, stays for 300 ms, then fades out over 960 ms. */
const FOUND_BLINK_MS = 600 + 300 + 960;
const FOUND_BLINK: Keyframe[] = [
  { opacity: 1, offset: 0 },
  { opacity: 0, offset: 300 / FOUND_BLINK_MS },
  { opacity: 1, offset: 600 / FOUND_BLINK_MS },
  { opacity: 1, offset: 900 / FOUND_BLINK_MS },
  { opacity: 0, offset: 1 },
];

/** PROTOTYPE: the English names das_client gives the SignalFunctions it knows. */
const DAS_FUNCTION_NAMES: Record<string, string> = {
  entry: 'Entry signal',
  exit: 'Exit signal',
  intermediate: 'Section signal',
  block: 'Block',
  protection: 'Protection signal',
  laneChange: 'Cross-over',
};

/** The card of one JourneyPoint in the Journey view. */
@Component({
  imports: [SbbCard, SbbCardButton, SbbChipLabel],
  selector: 'app-journey-card',
  styles: `
    :host {
      display: block;
      position: relative;
    }
    sbb-card {
      --sbb-card-hover-shift: 0;
      box-shadow: none;
      transition: background-color 0.15s;
    }
    sbb-card:hover:not(.selected) {
      --sbb-card-background-color: color-mix(
        in srgb,
        var(--sbb-background-color-4) 25%,
        var(--sbb-background-color-3)
      );
    }
    sbb-card.selected {
      --sbb-card-background-color: var(--sbb-background-color-4);
    }
    .found-ring {
      position: absolute;
      inset: 0;
      border: var(--sbb-border-width-2x) solid var(--sbb-color-primary);
      border-radius: var(--sbb-border-radius-4x);
      pointer-events: none;
      opacity: 0;
    }
    .line {
      display: flex;
      align-items: center;
      gap: 1rem;
    }
    .marker {
      flex: none;
      width: 0.875rem;
      height: 0.875rem;
      border: 3px solid var(--sbb-color-3);
      border-radius: 50%;
    }
    .marker.Stopping_Point {
      background: var(--sbb-color-3);
    }
    .marker.Skipped_Stopping_Point {
      border-style: dashed;
    }
    .marker.signal {
      width: 0.75rem;
      height: 0.25rem;
      border: 0;
      border-radius: 0;
      background: var(--sbb-color-4);
    }
    .main {
      flex: 1 1 auto;
      min-width: 0;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .name {
      font-size: 1.25rem;
      font-weight: bold;
    }
    .fn,
    .signal-name {
      font-weight: normal;
    }
    .empty {
      color: var(--sbb-color-4);
      font-style: italic;
    }
    .stop {
      flex: none;
      font-size: 0.875rem;
      color: var(--sbb-color-4);
    }
    .short {
      flex: none;
      min-width: 3.5rem;
      text-align: end;
    }
    .abbreviation {
      font-size: 1.25rem;
      font-weight: bold;
    }
    .location {
      flex: none;
      width: 6rem;
      text-align: end;
      font-size: 0.875rem;
      font-variant-numeric: tabular-nums;
      color: var(--sbb-color-4);
    }
    /* A transparent button over a row that is not an sbb-card. */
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

    /* Variant B: the rows of the das_client table. */
    .row {
      position: relative;
      display: grid;
      grid-template-columns: 5.5rem 3rem minmax(0, 1fr) auto auto;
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
    .row .location {
      width: auto;
      text-align: start;
      font-size: 1.125rem;
      color: inherit;
    }
    .row .name,
    .row .abbreviation {
      font-size: 1.5rem;
      line-height: 2rem;
    }
    .route {
      align-self: stretch;
      position: relative;
      margin-block: 0 -0.5rem;
    }
    .row.signal .route {
      margin-block: 0;
    }
    .route::before {
      content: '';
      position: absolute;
      inset: 0 auto -1px calc(50% - 1px);
      width: 2px;
      background: var(--sbb-color-1);
    }
    .route .circle {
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
    .route .circle.Skipped_Stopping_Point {
      background: var(--sbb-background-color-1);
    }
    .row .chip {
      display: flex;
      align-items: center;
      height: 2rem;
    }

    /* Variant C: a card per Service Point, Signals as lines between the cards. */
    .station .line {
      gap: 1.25rem;
    }
    .station .name,
    .station .abbreviation {
      font-size: 1.5rem;
      line-height: 2rem;
    }
    .station .main {
      display: flex;
      flex-direction: column;
    }
    .station small {
      font-size: 0.8125rem;
      font-weight: normal;
      color: var(--sbb-color-4);
    }
    .stop-word {
      flex: none;
      font-size: 0.8125rem;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--sbb-color-4);
    }
    .stop-word.Stopping_Point {
      font-weight: bold;
      color: var(--sbb-color-1);
    }
    .stop-word.Skipped_Stopping_Point {
      text-decoration: line-through;
    }
    .between {
      position: relative;
      display: flex;
      align-items: center;
      gap: 1.25rem;
      margin-inline: 2.1rem 0;
      padding: 0.125rem 1.5rem 0.125rem 1.75rem;
      border-left: 2px solid var(--sbb-color-4);
      border-radius: 0 0.5rem 0.5rem 0;
    }
    .between::before {
      content: '';
      position: absolute;
      left: 0;
      top: 50%;
      width: 0.75rem;
      border-top: 2px solid var(--sbb-color-4);
    }
    .between:hover {
      background: var(--sbb-background-color-2);
    }
    .between.selected {
      background: var(--sbb-background-color-4);
    }
  `,
  template: `
    @let r = journeyPoint();
    @let v = variant();
    @if (v === 'B') {
      <div class="row" [class]="r.kind" [class.selected]="selected()">
        <button
          type="button"
          class="hit"
          (click)="selectCard.emit()"
          (keydown.delete)="requestDelete($event)"
        >
          Edit {{ label() }}
        </button>
        <span class="location">{{ r.location }} m</span>
        <span class="route" aria-hidden="true">
          @if (
            r.kind === 'servicePoint' && r.stopSkipPass && r.stopSkipPass !== 'Passing_Point'
          ) {
            <span class="circle" [class]="r.stopSkipPass"></span>
          }
        </span>
        @if (r.kind === 'servicePoint') {
          <span class="main name">{{ label() }}</span>
          <span class="chip">
            @if (stop(); as stop) {
              <sbb-chip-label size="xxs" color="white">{{ stop }}</sbb-chip-label>
            }
          </span>
          <span class="short abbreviation">{{ r.abbreviation }}</span>
        } @else {
          <span class="main fn" [class.empty]="!functions()">{{
            functions() || '(no SignalFunction)'
          }}</span>
          <span></span>
          <span class="short signal-name">{{ r.signalName }}</span>
        }
      </div>
    } @else if (v === 'C' && r.kind === 'signal') {
      <div class="between" [class.selected]="selected()">
        <button
          type="button"
          class="hit"
          (click)="selectCard.emit()"
          (keydown.delete)="requestDelete($event)"
        >
          Edit {{ label() }}
        </button>
        <span class="main fn" [class.empty]="!functions()">{{
          functions() || '(no SignalFunction)'
        }}</span>
        <span class="short signal-name">{{ r.signalName }}</span>
        <span class="location">{{ r.location }} m</span>
      </div>
    } @else {
      <sbb-card
        [color]="v === 'C' ? 'white' : 'milk'"
        [class.selected]="selected()"
        [class.station]="v === 'C'"
      >
        <sbb-card-button (click)="selectCard.emit()" (keydown.delete)="requestDelete($event)"
          >Edit {{ label() }}</sbb-card-button
        >
        <div class="line">
          @if (r.kind === 'servicePoint') {
            <span class="marker" [class]="r.stopSkipPass ?? ''" aria-hidden="true"></span>
            <span class="main name">
              {{ label() }}
              @if (v === 'C') {
                <small
                  >{{ r.countryCode }} {{ r.primaryLocationCode }} · {{ r.timingPointId }}</small
                >
              }
            </span>
            @if (v === 'C') {
              <span class="stop-word" [class]="r.stopSkipPass ?? ''">{{ stop() }}</span>
            } @else {
              <span class="stop">{{ stop() }}</span>
            }
            <span class="short abbreviation">{{ r.abbreviation }}</span>
          } @else {
            <span class="marker signal" aria-hidden="true"></span>
            <span class="main fn" [class.empty]="!functions()">{{
              functions() || '(no SignalFunction)'
            }}</span>
            <span class="short signal-name">{{ r.signalName }}</span>
          }
          <span class="location">{{ r.location }} m</span>
        </div>
      </sbb-card>
    }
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

  protected readonly label = computed(() => journeyPointLabel(this.journeyPoint()));
  /** PROTOTYPE: the card variant from `?variant=`. */
  protected readonly variant = prototypeVariant;
  protected readonly stop = computed(() => {
    const point = this.journeyPoint();
    return point.kind === 'servicePoint' ? stopSkipPassLabel(point.stopSkipPass) : '';
  });
  /** Variant B names the functions as das_client does. A and C show the values of the file. */
  protected readonly functions = computed(() => {
    const point = this.journeyPoint();
    if (point.kind !== 'signal') {
      return '';
    }
    return this.variant() === 'B'
      ? point.functions.map((value) => DAS_FUNCTION_NAMES[value] ?? value).join('/')
      : point.functions.join(' / ');
  });
}

/** What the user calls a JourneyPoint: its name, or a stand-in when the name is missing. */
export function journeyPointLabel(point: JourneyPoint): string {
  return point.kind === 'servicePoint'
    ? (point.name ?? point.abbreviation ?? point.timingPointId)
    : point.signalName || point.functions.join(' / ') || '(no Signal name)';
}
