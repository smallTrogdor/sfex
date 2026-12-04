import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import type { ProtectionSectionEntry } from '../../../../domain';

export type ProtectionSectionPatch = Partial<Omit<ProtectionSectionEntry, 'id' | 'kind'>>;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-protection-section-editor',
  templateUrl: './protection-section-editor.html',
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
export class ProtectionSectionEditor {
  readonly point = input.required<ProtectionSectionEntry>();
  readonly patch = output<ProtectionSectionPatch>();

  protected updateDesignation(value: string): void {
    this.patch.emit({ designation: value === '' ? undefined : value });
  }

  protected updateLength(value: string): void {
    const trimmed = value.trim();
    if (trimmed === '') {
      this.patch.emit({ lengthMeters: undefined });
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) return;
    this.patch.emit({ lengthMeters: parsed });
  }
}
