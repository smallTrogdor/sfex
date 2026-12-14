// PROTOTYPE: the floating bar at the bottom of the window that cycles the variants. Hidden in a
// production build. Throwaway with the prototype.
import { Component, computed, HostListener, input, isDevMode } from '@angular/core';
import { prototypeVariant, setPrototypeVariant } from '../../util';

export interface PrototypeVariantOption {
  readonly key: string;
  readonly name: string;
}

@Component({
  selector: 'app-prototype-switcher',
  styles: `
    :host {
      position: fixed;
      z-index: 1000;
      bottom: 1rem;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.375rem 0.5rem;
      border-radius: 999px;
      background: #1a1a1a;
      color: #fff;
      font: 0.8125rem/1.25 ui-monospace, Menlo, monospace;
      box-shadow: 0 6px 24px rgba(0, 0, 0, 0.35);
    }
    :host.hidden {
      display: none;
    }
    button {
      width: 1.75rem;
      height: 1.75rem;
      border: 0;
      border-radius: 50%;
      background: #444;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    button:hover {
      background: #666;
    }
    .label {
      padding-inline: 0.25rem;
      white-space: nowrap;
    }
    .label strong {
      color: #ffd54f;
    }
  `,
  host: { '[class.hidden]': '!visible' },
  template: `
    <button type="button" aria-label="Previous variant" (click)="cycle(-1)">←</button>
    <span class="label">
      PROTOTYPE <strong>{{ current() }}</strong>
      @if (currentName(); as name) {
        · {{ name }}
      }
    </span>
    <button type="button" aria-label="Next variant" (click)="cycle(1)">→</button>
  `,
})
export class PrototypeSwitcher {
  readonly variants = input.required<readonly PrototypeVariantOption[]>();
  protected readonly visible = isDevMode();
  protected readonly current = prototypeVariant;
  protected readonly currentName = computed(
    () => this.variants().find((variant) => variant.key === this.current())?.name,
  );

  @HostListener('window:keydown', ['$event'])
  protected onKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const typing =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target?.isContentEditable;
    if (typing || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) {
      return;
    }
    this.cycle(event.key === 'ArrowLeft' ? -1 : 1);
  }

  protected cycle(delta: number): void {
    const keys = this.variants().map((variant) => variant.key);
    const index = Math.max(0, keys.indexOf(this.current()));
    setPrototypeVariant(keys[(index + delta + keys.length) % keys.length]);
  }
}
