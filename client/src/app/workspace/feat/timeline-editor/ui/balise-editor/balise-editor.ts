import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import type { BaliseEntry } from '../../../../domain';

export type BalisePatch = Partial<Omit<BaliseEntry, 'id' | 'kind'>>;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-balise-editor',
  templateUrl: './balise-editor.html',
  styles: [
    `
      :host > div {
        display: flex;
        flex-direction: column;
        gap: var(--sbb-spacing-fixed-2x);
      }
    `,
  ],
  imports: [FormsModule, SbbFormField],
})
export class BaliseEditor {
  readonly point = input.required<BaliseEntry>();
  readonly patch = output<BalisePatch>();

  protected update<K extends keyof BalisePatch>(key: K, value: BalisePatch[K]): void {
    this.patch.emit({ [key]: value });
  }

  protected updateNumber(value: string): void {
    const trimmed = value.trim();
    if (trimmed === '') {
      this.patch.emit({ number: undefined });
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) return;
    this.patch.emit({ number: parsed });
  }
}
