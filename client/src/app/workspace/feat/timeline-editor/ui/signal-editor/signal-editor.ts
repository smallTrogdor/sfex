import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import type { SignalEntry } from '../../../../domain';

export type SignalPatch = Partial<Omit<SignalEntry, 'id' | 'kind'>>;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-signal-editor',
  templateUrl: './signal-editor.html',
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
export class SignalEditor {
  readonly point = input.required<SignalEntry>();
  readonly patch = output<SignalPatch>();

  protected update<K extends keyof SignalPatch>(key: K, value: SignalPatch[K]): void {
    this.patch.emit({ [key]: value });
  }
}
