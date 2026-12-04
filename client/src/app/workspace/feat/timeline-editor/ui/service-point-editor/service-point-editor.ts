import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import type { ServicePointEntry } from '../../../../domain';

export type ServicePointPatch = Partial<Omit<ServicePointEntry, 'id' | 'kind'>>;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-service-point-editor',
  templateUrl: './service-point-editor.html',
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
export class ServicePointEditor {
  readonly point = input.required<ServicePointEntry>();
  readonly patch = output<ServicePointPatch>();

  protected update<K extends keyof ServicePointPatch>(key: K, value: ServicePointPatch[K]): void {
    this.patch.emit({ [key]: value });
  }
}
