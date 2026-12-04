import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import type { SpeedChangeEntry, SpeedValue } from '../../../../domain';

export type SpeedChangePatch = Partial<Omit<SpeedChangeEntry, 'id' | 'kind'>>;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-speed-change-editor',
  templateUrl: './speed-change-editor.html',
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
export class SpeedChangeEditor {
  readonly point = input.required<SpeedChangeEntry>();
  readonly patch = output<SpeedChangePatch>();

  protected textValue(): string {
    const speeds = this.point().speeds ?? [];
    return speeds.map((speed) => `${speed.trainSeries ?? ''}:${speed.speed ?? ''}`).join(', ');
  }

  protected updateSpeeds(value: string): void {
    const trimmed = value.trim();
    if (trimmed === '') {
      this.patch.emit({ speeds: undefined });
      return;
    }
    const speeds: SpeedValue[] = [];
    for (const chunk of trimmed.split(',')) {
      const [series, speed] = chunk.split(':').map((part) => part.trim());
      const entry: SpeedValue = {};
      if (series !== undefined && series !== '') entry.trainSeries = series;
      if (speed !== undefined && speed !== '') {
        const parsed = Number(speed);
        if (!Number.isFinite(parsed)) return;
        entry.speed = parsed;
      }
      speeds.push(entry);
    }
    this.patch.emit({ speeds });
  }
}
