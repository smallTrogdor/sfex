import { Component, computed, input, output } from '@angular/core';
import { SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import type { JourneySegmentProfileReference } from '../../../../domain';

/** The Segment boundary above the cards of one SegmentProfileReference in the Segment view. */
@Component({
  imports: [SbbSecondaryButton],
  selector: 'app-segment-boundary',
  styles: `
    :host {
      display: block;
    }
    .row {
      display: flex;
      align-items: center;
      border-top: 2px solid var(--sbb-color-charcoal);
    }
    .boundary {
      flex: 1 1 auto;
      padding: 0.5rem 1rem;
      font-weight: bold;
      font-variant-numeric: tabular-nums;
    }
    .boundary:focus-visible {
      outline: 3px solid var(--sbb-color-charcoal);
      outline-offset: 2px;
    }
    .boundary.movable {
      cursor: grab;
    }
    .boundary.previewing {
      outline: 2px dashed var(--sbb-color-charcoal);
      outline-offset: -2px;
    }
    .hint {
      margin-left: 0.5rem;
      font-size: 0.875rem;
      font-weight: normal;
      color: var(--sbb-color-4);
    }
    .remove {
      margin-inline-end: 0.5rem;
    }
    .row.unresolved {
      border-top-style: dashed;
    }
    .boundary.unresolved {
      color: var(--sbb-color-4);
    }
  `,
  template: `
    <div class="row" [class.unresolved]="!segmentProfile().resolved">
      <div
        class="boundary"
        role="group"
        tabindex="0"
        [class.unresolved]="!segmentProfile().resolved"
        [class.movable]="movable()"
        [class.previewing]="previewing()"
        [attr.aria-label]="'Segment boundary ' + accessibleSummary()"
        [attr.aria-description]="movable() ? keyboardHint : null"
        (keydown)="keydown($event)"
      >
        {{ summary() }}
        @if (previewing()) {
          <span class="hint">Enter applies, Escape cancels</span>
        }
      </div>
      @if (removable()) {
        <sbb-secondary-button
          class="remove"
          size="s"
          icon-name="trash-small"
          [attr.aria-label]="'Remove ' + segmentProfile().segmentProfileId"
          (click)="remove.emit()"
        >
          Remove
        </sbb-secondary-button>
      }
    </div>
  `,
})
export class SegmentBoundary {
  readonly segmentProfile = input.required<JourneySegmentProfileReference>();
  /** Whether the user can move this Segment boundary. */
  readonly movable = input(false);
  /** Whether a keyboard preview of a move is showing. */
  readonly previewing = input(false);
  /** The user pressed Up (-1) or Down (1) to preview moving past one more card. */
  readonly nudge = output<-1 | 1>();
  /** Whether the user can remove this SegmentProfile, which only an inserted one allows. */
  readonly removable = input(false);
  readonly remove = output<void>();
  readonly previewApply = output<void>();
  readonly previewCancel = output<void>();

  protected readonly keyboardHint =
    'Up and Down preview moving the Segment boundary one card. Enter applies, Escape cancels.';

  protected readonly summary = computed(() => parts(this.segmentProfile()).join(' · '));
  protected readonly accessibleSummary = computed(() => parts(this.segmentProfile()).join(', '));

  protected keydown(event: KeyboardEvent): void {
    if (!this.movable() || event.target !== event.currentTarget) {
      return;
    }
    const actions: Record<string, () => void> = {
      ArrowUp: () => this.nudge.emit(-1),
      ArrowDown: () => this.nudge.emit(1),
      Enter: () => this.previewApply.emit(),
      Escape: () => this.previewCancel.emit(),
    };
    if (actions[event.key]) {
      event.preventDefault();
      actions[event.key]();
    }
  }
}

/** `SP_ID`, `SP_Name` and `SP_Length`, or `SP_ID` and "not uploaded". Missing values are left out. */
function parts(segmentProfile: JourneySegmentProfileReference): string[] {
  if (!segmentProfile.resolved) {
    return [segmentProfile.segmentProfileId, 'not uploaded'];
  }
  return [
    segmentProfile.segmentProfileId,
    ...(segmentProfile.name ? [segmentProfile.name] : []),
    ...(segmentProfile.length === undefined ? [] : [`${segmentProfile.length} m`]),
  ];
}
