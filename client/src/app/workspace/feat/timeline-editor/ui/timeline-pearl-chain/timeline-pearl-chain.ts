import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SbbPearlChain, SbbPearlChainNode } from '@sbb-esta/lyne-angular/pearl-chain';
import type { TimelinePoint } from '../../../../domain';

@Component({
  selector: 'app-timeline-pearl-chain',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SbbPearlChain, SbbPearlChainNode],
  templateUrl: './timeline-pearl-chain.html',
  styleUrl: './timeline-pearl-chain.scss',
  host: {
    'aria-hidden': 'true',
    '[class.timeline-pearl-chain--hidden]': 'stops().length < 2',
  },
})
export class TimelinePearlChain {
  readonly rows = input.required<readonly { readonly point: TimelinePoint }[]>();

  protected readonly stops = computed(() =>
    this.rows()
      .map((row, index) => ({ point: row.point, row: index + 1 }))
      .filter(({ point }) => point.kind === 'servicePoint'),
  );
}
