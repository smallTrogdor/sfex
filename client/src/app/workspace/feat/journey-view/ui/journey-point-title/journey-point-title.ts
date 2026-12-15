import { Component, input } from '@angular/core';

/** The sidebar title of a selected JourneyPoint: its label in bold, its kind in light text below. */
@Component({
  selector: 'app-journey-point-title',
  styles: `
    span {
      display: block;
    }
    .label {
      font-weight: bold;
    }
    .kind {
      font-size: 0.875rem;
      font-weight: 300;
      color: var(--sbb-color-4);
    }
  `,
  template: `
    <span class="label">{{ label() }}</span>
    <span class="kind">{{ kind() }}</span>
  `,
})
export class JourneyPointTitle {
  readonly label = input.required<string>();
  /** The JourneyPoint type in the language of the user interface, such as "Service Point". */
  readonly kind = input.required<string>();
}
