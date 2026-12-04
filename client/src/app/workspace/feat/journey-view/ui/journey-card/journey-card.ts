import { Component, computed, input, output } from '@angular/core';
import { SbbCard, SbbCardButton } from '@sbb-esta/lyne-angular/card';
import { SbbChipLabel } from '@sbb-esta/lyne-angular/chip-label';
import { SbbTitle } from '@sbb-esta/lyne-angular/title';
import { stopSkipPassLabel, type JourneyPoint } from '../../../../domain';

/** The card of one JourneyPoint in the Journey view. */
@Component({
  imports: [SbbCard, SbbCardButton, SbbChipLabel, SbbTitle],
  selector: 'app-journey-card',
  styles: `
    :host {
      display: block;
    }
    sbb-card {
      --sbb-card-hover-shift: 0;
      transition:
        box-shadow 0.15s,
        background-color 0.15s;
    }
    sbb-card.selected {
      box-shadow: 0 0 0 2px var(--sbb-color-charcoal);
    }
    sbb-card.found {
      box-shadow: 0 0 0 3px var(--sbb-color-orange);
      background-color: color-mix(in srgb, var(--sbb-color-peach) 25%, transparent);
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
  `,
  template: `
    @let r = journeyPoint();
    <sbb-card color="milk" [class.selected]="selected()" [class.found]="found()">
      <sbb-card-button (click)="selectCard.emit()" (keydown.delete)="requestDelete($event)"
        >Edit {{ label() }}</sbb-card-button
      >
      <div class="line">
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
        <span class="location">{{ r.location }} m</span>
      </div>
    </sbb-card>
  `,
})
export class JourneyCard {
  readonly journeyPoint = input.required<JourneyPoint>();
  readonly selected = input(false);
  /** The search result the user jumped to. */
  readonly found = input(false);
  readonly selectCard = output();
  /** The user pressed the Delete key on the focused card. */
  readonly deleteCard = output();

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
