import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import type { CurvePointEntry, SpeedValue } from '../../../../domain';

export type CurvePointPatch = Partial<Omit<CurvePointEntry, 'id' | 'kind'>>;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-curve-point-editor',
  templateUrl: './curve-point-editor.html',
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
export class CurvePointEditor {
  readonly point = input.required<CurvePointEntry>();
  readonly patch = output<CurvePointPatch>();

  protected updateCurvePointType(value: string): void {
    if (value !== 'begin' && value !== 'end') return;
    this.patch.emit({ curvePointType: value });
  }

  protected updateCurveType(value: string): void {
    this.patch.emit({ curveType: value === '' ? undefined : value });
  }

  protected speedsText(): string {
    return (this.point().speeds ?? [])
      .map((speed) => `${speed.trainSeries ?? ''}:${speed.speed ?? ''}`)
      .join(', ');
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
