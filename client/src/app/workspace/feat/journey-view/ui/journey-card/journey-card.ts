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
import { SbbTitle } from '@sbb-esta/lyne-angular/title';
import {
  positionText,
  stopSkipPassLabel,
  type JourneyPoint,
  type KilometreVariant,
} from '../../../../domain';

/** The found border blinks once over 600 ms, stays for 300 ms, then fades out over 960 ms. */
const FOUND_BLINK_MS = 600 + 300 + 960;
const FOUND_BLINK: Keyframe[] = [
  { opacity: 1, offset: 0 },
  { opacity: 0, offset: 300 / FOUND_BLINK_MS },
  { opacity: 1, offset: 600 / FOUND_BLINK_MS },
  { opacity: 1, offset: 900 / FOUND_BLINK_MS },
  { opacity: 0, offset: 1 },
];

/** The card of one JourneyPoint in the Journey view. */
@Component({
  imports: [SbbCard, SbbCardButton, SbbChipLabel, SbbTitle],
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
    .title {
      flex: 1 1 auto;
      min-width: 0;
      display: flex;
      align-items: baseline;
      gap: 0.75rem;
    }
    sbb-title {
      margin: 0;
    }
    .detail {
      color: var(--sbb-color-4);
      font-size: 0.875rem;
    }
    .empty {
      color: var(--sbb-color-4);
      font-style: italic;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      justify-content: end;
      gap: 0.375rem;
    }
    .location {
      flex: none;
      width: 7rem;
      text-align: end;
      font-variant-numeric: tabular-nums;
    }
    /* PROTOTYPE (#50) variant A: the kilometre takes the column the location had. */
    .location .unit {
      margin-right: 0.25rem;
      font-size: 0.75rem;
      color: var(--sbb-color-4);
    }
    .location.fallback {
      font-style: italic;
      color: var(--sbb-color-4);
    }
    /* PROTOTYPE (#50) variant B: the kilometre leads the card, as the km column in das_client. */
    .km-first {
      flex: none;
      display: flex;
      flex-direction: column;
      width: 4.5rem;
      margin-right: 0.25rem;
      padding-right: 0.75rem;
      border-right: 1px solid var(--sbb-color-cloud);
      font-weight: bold;
      font-variant-numeric: tabular-nums;
      text-align: end;
      color: var(--sbb-color-2);
    }
    .km-first.fallback {
      font-weight: normal;
      font-style: italic;
      font-size: 0.875rem;
      color: var(--sbb-color-4);
    }
  `,
  template: `
    @let r = journeyPoint();
    @let pos = position();
    <sbb-card color="milk" [class.selected]="selected()">
      <sbb-card-button (click)="selectCard.emit()" (keydown.delete)="requestDelete($event)"
        >Edit {{ label() }}</sbb-card-button
      >
      <div class="line">
        @if (variant() === 'B') {
          <span class="km-first" [class.fallback]="pos.kind === 'm'">
            @if (pos.kind === 'km') {
              @for (value of pos.values; track $index) {
                <span>{{ value }}</span>
              }
            } @else {
              <span>{{ pos.value }}</span>
            }
          </span>
        }
        @if (r.kind === 'servicePoint') {
          <span class="marker" [class]="r.stopSkipPass ?? ''" aria-hidden="true"></span>
          <span class="title">
            <sbb-title level="5" visualLevel="5">{{ label() }}</sbb-title>
            <span class="detail">{{ detail() }}</span>
          </span>
        } @else {
          <span class="marker signal" aria-hidden="true"></span>
          <span class="title">
            <span [class.empty]="!r.signalName">{{ label() }}</span>
          </span>
          <span class="chips">
            @for (value of r.functions; track $index) {
              <sbb-chip-label size="xxs" color="white">{{ value }}</sbb-chip-label>
            }
          </span>
        }
        @if (variant() === 'A') {
          <span class="location" [class.fallback]="pos.kind === 'm'">
            @if (pos.kind === 'km') {
              <span class="unit">km</span>{{ pos.values.join(' · ') }}
            } @else {
              {{ pos.value }}
            }
          </span>
        }
      </div>
    </sbb-card>
    <span #foundRing class="found-ring" aria-hidden="true"></span>
  `,
})
export class JourneyCard {
  readonly journeyPoint = input.required<JourneyPoint>();
  /** PROTOTYPE (#50): which of the three kilometre variants the card renders. */
  readonly variant = input<KilometreVariant>('A');
  protected readonly position = computed(() => positionText(this.journeyPoint(), this.variant()));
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
  protected readonly detail = computed(() => {
    const point = this.journeyPoint();
    return point.kind === 'servicePoint'
      ? [point.abbreviation, stopSkipPassLabel(point.stopSkipPass)].filter(Boolean).join(' · ')
      : '';
  });
}

/** What the user calls a JourneyPoint: its name, or a stand-in when the name is missing. */
export function journeyPointLabel(point: JourneyPoint): string {
  return point.kind === 'servicePoint'
    ? (point.name ?? point.abbreviation ?? point.timingPointId)
    : (point.signalName ?? '(no Signal name)');
}
