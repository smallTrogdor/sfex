import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Business-independent panel surface used by every workspace content region
 * (Train, Timeline, Inspector, Segments). Owns the shared border, radius,
 * padding and header pattern so feature SCSS does not have to repeat it.
 *
 * Exposes a title, optional item count and three content projection slots:
 * `[slot=actions]` (primary action for the panel), `[slot=header-aside]`
 * (secondary header content) and the default slot (body). The host element
 * is a `section` with `aria-labelledby` pointing at the heading, so the
 * panel also serves as an addressable landmark for the a11y skip link.
 */
let panelId = 0;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-panel',
  templateUrl: './panel.html',
  styleUrl: './panel.scss',
  host: {
    role: 'region',
    '[attr.aria-labelledby]': 'headingId()',
    class: 'app-panel-host',
  },
})
export class Panel {
  readonly label = input.required<string>();
  /** Optional item count rendered next to the title (`12 points`). */
  readonly count = input<number | string | null | undefined>(undefined);
  /** Heading level the title renders as. Panels default to `h2`. */
  readonly level = input<2 | 3>(2);

  readonly #id = ++panelId;
  protected readonly headingId = computed(() => `app-panel-${this.#id}-heading`);
  protected readonly countLabel = computed(() => {
    const value = this.count();
    if (value === undefined || value === null || value === '') return null;
    return String(value);
  });
}
