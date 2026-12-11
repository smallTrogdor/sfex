// PROTOTYPE for #66. Throwaway code, not for main.
import { Component, input, output } from '@angular/core';

export interface PrototypeVariant {
  readonly key: string;
  readonly name: string;
}

/** The floating bar that cycles through the variants of a UI prototype. */
@Component({
  selector: 'app-prototype-switcher',
  host: { '(document:keydown)': 'keydown($event)' },
  styles: `
    :host {
      position: fixed;
      z-index: 10000;
      bottom: 1rem;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.375rem 0.5rem;
      border-radius: 999px;
      background: #1b1b3a;
      color: #fff;
      font:
        0.8125rem/1.2 ui-monospace,
        monospace;
      box-shadow: 0 4px 16px rgb(0 0 0 / 40%);
    }
    button {
      width: 1.75rem;
      height: 1.75rem;
      border: 0;
      border-radius: 50%;
      background: #ffd400;
      color: #1b1b3a;
      font: inherit;
      font-weight: bold;
      cursor: pointer;
    }
    small {
      display: block;
      opacity: 0.7;
    }
  `,
  template: `
    <button type="button" aria-label="Previous variant" (click)="cycle(-1)">←</button>
    <span>
      PROTOTYPE {{ current().key }} ({{ current().name }})
      <small>{{ status() }}</small>
    </span>
    <button type="button" aria-label="Next variant" (click)="cycle(1)">→</button>
  `,
})
export class PrototypeSwitcher {
  readonly variants = input.required<readonly PrototypeVariant[]>();
  readonly current = input.required<PrototypeVariant>();
  /** The state of the prototype, shown under the variant name. */
  readonly status = input('');
  readonly pick = output<string>();

  protected cycle(delta: number): void {
    const variants = this.variants();
    const index = variants.indexOf(this.current());
    this.pick.emit(variants[(index + delta + variants.length) % variants.length].key);
  }

  /** Left and right cycle, unless the focus is in a field or on the stepper, which use the keys. */
  protected keydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (target.closest?.('input, textarea, select, [contenteditable], sbb-step-label')) {
      return;
    }
    if (event.key === 'ArrowLeft') {
      this.cycle(-1);
    } else if (event.key === 'ArrowRight') {
      this.cycle(1);
    }
  }
}
