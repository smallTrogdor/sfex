// PROTOTYPE for #81, throwaway. The floating bar that flips between the variants with ?variant=.
import { Component, HostListener, input, model } from '@angular/core';

@Component({
  selector: 'app-prototype-variant-switcher',
  styles: `
    :host {
      position: fixed; bottom: 1.5rem; left: 50%; transform: translateX(-50%); z-index: 1000;
      display: flex; align-items: center; gap: 0.5rem; padding: 0.375rem 0.5rem;
      background: #111; color: #fff; border-radius: 2rem; box-shadow: 0 6px 24px rgb(0 0 0 / 0.35);
      font: 600 0.875rem system-ui, sans-serif;
    }
    button { all: unset; cursor: pointer; width: 2rem; height: 2rem; display: grid; place-items: center; border-radius: 50%; }
    button:hover { background: #333; }
    span { min-width: 11rem; text-align: center; }
  `,
  template: `
    <button aria-label="Previous variant" (click)="step(-1)">←</button>
    <span>{{ current() }} ({{ names()[current()] }})</span>
    <button aria-label="Next variant" (click)="step(1)">→</button>
  `,
})
export class PrototypeVariantSwitcher {
  readonly names = input.required<Record<string, string>>();
  readonly current = model.required<string>();

  @HostListener('document:keydown', ['$event'])
  protected onKey(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, [contenteditable]')) return;
    if (event.key === 'ArrowLeft') this.step(-1);
    if (event.key === 'ArrowRight') this.step(1);
  }

  protected step(delta: number): void {
    const keys = Object.keys(this.names());
    const next = keys[(keys.indexOf(this.current()) + delta + keys.length) % keys.length];
    this.current.set(next);
    const url = new URL(location.href);
    url.searchParams.set('variant', next);
    history.replaceState(history.state, '', url);
  }
}
