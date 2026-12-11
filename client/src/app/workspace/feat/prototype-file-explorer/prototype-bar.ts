// PROTOTYPE, throwaway. The floating bar that switches the variant and loads a sample Journey.
// It is not part of the design under review.
import { Component, computed, input, isDevMode, output } from '@angular/core';
import { VARIANTS, type VariantKey } from './explorer-model';
import type { SampleKind } from './samples';

@Component({
  selector: 'app-prototype-bar',
  host: { '(document:keydown)': 'onKey($event)' },
  styles: `
    :host {
      position: fixed;
      z-index: 2000;
      bottom: 1rem;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.375rem 0.75rem;
      border-radius: 2rem;
      background: #1b1b3a;
      color: #fff;
      box-shadow: 0 0.5rem 1.5rem rgb(0 0 0 / 35%);
      font: 0.8125rem/1.2 monospace;
      white-space: nowrap;
    }
    button {
      padding: 0.25rem 0.625rem;
      border: 1px solid rgb(255 255 255 / 35%);
      border-radius: 1rem;
      background: none;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    button:hover {
      background: rgb(255 255 255 / 15%);
    }
    .label {
      min-width: 11rem;
      text-align: center;
    }
    .rule {
      width: 1px;
      height: 1.25rem;
      background: rgb(255 255 255 / 35%);
    }
  `,
  template: `
    @if (shown) {
      <button type="button" aria-label="Previous variant" (click)="cycle(-1)">←</button>
      <span class="label">{{ variant() }} ({{ name() }})</span>
      <button type="button" aria-label="Next variant" (click)="cycle(1)">→</button>
      <span class="rule"></span>
      <span>Journey:</span>
      <button type="button" (click)="sample.emit('empty')">empty</button>
      <button type="button" (click)="sample.emit('small')">3 files</button>
      <button type="button" (click)="sample.emit('big')">393 files</button>
      <span class="rule"></span>
      <button type="button" (click)="sample.emit('upload')">stage a sample upload</button>
    }
  `,
})
export class PrototypeBar {
  readonly variant = input.required<VariantKey>();
  readonly variantChange = output<VariantKey>();
  readonly sample = output<SampleKind>();

  protected readonly shown = isDevMode();
  protected readonly name = computed(
    () => VARIANTS.find(({ key }) => key === this.variant())?.name ?? '',
  );

  protected cycle(step: number): void {
    const index = VARIANTS.findIndex(({ key }) => key === this.variant());
    this.variantChange.emit(VARIANTS[(index + step + VARIANTS.length) % VARIANTS.length].key);
  }

  protected onKey(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (
      !this.shown ||
      event.composedPath().some((node) => (node as HTMLElement).localName === 'sbb-dialog') ||
      target?.closest('input, textarea, [contenteditable]')
    ) {
      return;
    }
    if (event.key === 'ArrowLeft') {
      this.cycle(-1);
    }
    if (event.key === 'ArrowRight') {
      this.cycle(1);
    }
  }
}
