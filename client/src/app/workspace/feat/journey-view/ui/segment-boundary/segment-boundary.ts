import { Component, computed, input } from '@angular/core';
import type { JourneySegmentProfile } from '../../../../domain';

/** The Segment boundary above the cards of one SegmentProfileReference in the Segment view. */
@Component({
  selector: 'app-segment-boundary',
  styles: `
    :host {
      display: block;
    }
    .boundary {
      padding: 0.5rem 1rem;
      border-top: 2px solid var(--sbb-color-charcoal);
      font-weight: bold;
      font-variant-numeric: tabular-nums;
    }
    .boundary:focus-visible {
      outline: 3px solid var(--sbb-color-charcoal);
      outline-offset: 2px;
    }
    .boundary.missing {
      border-top-style: dashed;
      color: var(--sbb-color-4);
    }
  `,
  template: `
    <div
      class="boundary"
      role="group"
      tabindex="0"
      [class.missing]="!segmentProfile().uploaded"
      [attr.aria-label]="'Segment boundary ' + accessibleSummary()"
    >
      {{ summary() }}
    </div>
  `,
})
export class SegmentBoundary {
  readonly segmentProfile = input.required<JourneySegmentProfile>();

  protected readonly summary = computed(() => parts(this.segmentProfile()).join(' · '));
  protected readonly accessibleSummary = computed(() => parts(this.segmentProfile()).join(', '));
}

/** `SP_ID`, `SP_Name` and `SP_Length`, or `SP_ID` and "not uploaded". Missing values are left out. */
function parts(segmentProfile: JourneySegmentProfile): string[] {
  if (!segmentProfile.uploaded) {
    return [segmentProfile.segmentProfileId, 'not uploaded'];
  }
  return [
    segmentProfile.segmentProfileId,
    ...(segmentProfile.name ? [segmentProfile.name] : []),
    ...(segmentProfile.length === undefined ? [] : [`${segmentProfile.length} m`]),
  ];
}
