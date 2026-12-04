// PROTOTYPE, throw me away. Floating bar that cycles through the variants.
import { Component, computed, HostListener, input, output } from '@angular/core';

export interface PrototypeVariant {
  readonly key: string;
  readonly name: string;
}

@Component({
  selector: 'app-prototype-switcher',
  styles: `
    :host {
      position: fixed; bottom: 1rem; left: 50%; transform: translateX(-50%); z-index: 1000;
      display: flex; align-items: center; gap: 0.25rem;
      padding: 0.25rem; border-radius: 999px;
      background: #111; color: #fff; box-shadow: 0 4px 16px rgb(0 0 0 / 35%);
      font: 600 0.875rem/1 system-ui, sans-serif;
    }
    button {
      all: unset; cursor: pointer; width: 2rem; height: 2rem; border-radius: 50%;
      display: grid; place-items: center;
    }
    button:hover, button:focus-visible { background: #333; }
    span { padding: 0 0.75rem; white-space: nowrap; }
  `,
  template: `
    <button type="button" aria-label="Previous variant" (click)="step(-1)">←</button>
    <span>{{ label() }}</span>
    <button type="button" aria-label="Next variant" (click)="step(1)">→</button>
  `,
})
export class PrototypeSwitcher {
  readonly variants = input.required<readonly PrototypeVariant[]>();
  readonly current = input.required<string>();
  readonly choose = output<string>();

  protected readonly label = computed(() => {
    const variant = this.variants().find((candidate) => candidate.key === this.current());
    return variant ? `${variant.key} (${variant.name})` : this.current();
  });

  @HostListener('document:keydown', ['$event'])
  protected onKey(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, [contenteditable], sbb-dialog, sbb-autocomplete')) {
      return;
    }
    if (event.key === 'ArrowLeft') {
      this.step(-1);
    } else if (event.key === 'ArrowRight') {
      this.step(1);
    }
  }

  protected step(direction: number): void {
    const variants = this.variants();
    const index = Math.max(0, variants.findIndex((variant) => variant.key === this.current()));
    this.choose.emit(variants[(index + direction + variants.length) % variants.length].key);
  }
}
