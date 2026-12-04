// PROTOTYPE (prototype/add-flow-main): floating bar that cycles through the variants of a UI prototype.
// The owning feature reads and writes the ?variant= search param. This bar only emits intent.

import { Component, computed, HostListener, input, isDevMode, output } from '@angular/core';

export interface PrototypeVariant {
  readonly key: string;
  readonly name: string;
}

@Component({
  selector: 'app-prototype-switcher',
  styleUrl: './prototype-switcher.scss',
  template: `
    @if (visible) {
      <div class="bar" role="group" aria-label="Prototype variant">
        <button type="button" aria-label="Previous variant" (click)="step(-1)">&larr;</button>
        <span class="label">{{ currentVariant()?.key }} ({{ currentVariant()?.name }})</span>
        <button type="button" aria-label="Next variant" (click)="step(1)">&rarr;</button>
      </div>
    }
  `,
})
export class PrototypeSwitcher {
  readonly variants = input.required<readonly PrototypeVariant[]>();
  readonly current = input.required<string>();
  readonly changeVariant = output<string>();

  protected readonly visible = isDevMode();
  protected readonly currentVariant = computed(() =>
    this.variants().find((variant) => variant.key === this.current()),
  );

  @HostListener('document:keydown', ['$event'])
  protected onKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (
      !this.visible ||
      target?.closest('input, textarea, select, [contenteditable], [data-keys-taken]')
    ) {
      return;
    }
    if (event.key === 'ArrowLeft') {
      this.step(-1);
    } else if (event.key === 'ArrowRight') {
      this.step(1);
    }
  }

  protected step(delta: number): void {
    const variants = this.variants();
    const index = variants.findIndex((variant) => variant.key === this.current());
    const next = variants[(index + delta + variants.length) % variants.length];
    this.changeVariant.emit(next.key);
  }
}
