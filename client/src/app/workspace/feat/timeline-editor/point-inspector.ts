import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SbbTransparentButton } from '@sbb-esta/lyne-angular/button';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbIcon } from '@sbb-esta/lyne-angular/icon';
import { SbbNotification } from '@sbb-esta/lyne-angular/notification';
import type {
  BaliseEntry,
  CurvePointEntry,
  ProtectionSectionEntry,
  ServicePointEntry,
  SignalEntry,
  SpeedChangeEntry,
  TimelinePoint,
  TimelinePointId,
} from '../../domain';
import { FixtureStore } from '../../data-access';
import { Panel } from '../../../shared/ui/panel';
import { BaliseEditor } from './ui/balise-editor';
import { CurvePointEditor } from './ui/curve-point-editor';
import { ProtectionSectionEditor } from './ui/protection-section-editor';
import { ServicePointEditor } from './ui/service-point-editor';
import { SignalEditor } from './ui/signal-editor';
import { SpeedChangeEditor } from './ui/speed-change-editor';

/**
 * Right-pane inspector for the currently selected timeline point. Shows
 * context (owning segment) first, then the shared Position fields, then the
 * per-kind editor. The empty state replaces the previous terse "nothing
 * selected" line with an explicit hint.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-point-inspector',
  templateUrl: './point-inspector.html',
  styleUrl: './point-inspector.scss',
  imports: [
    Panel,
    SbbIcon,
    SbbNotification,
    SbbTransparentButton,
    FormsModule,
    SbbFormField,
    BaliseEditor,
    CurvePointEditor,
    ProtectionSectionEditor,
    ServicePointEditor,
    SignalEditor,
    SpeedChangeEditor,
  ],
})
export class PointInspector {
  readonly #store = inject(FixtureStore);

  protected readonly error = signal<string | null>(null);
  protected readonly point = this.#store.selectedTimelinePoint;
  protected readonly ownerLabel = computed(() => {
    const point = this.point();
    if (!point) return 'Unassigned';
    const owner =
      point.kind === 'servicePoint'
        ? point
        : this.#store.timelineById().get(point.owningServicePointId!);
    return owner?.kind === 'servicePoint'
      ? owner.name || owner.abbreviation || 'Unnamed segment'
      : 'Unassigned';
  });
  protected readonly positionLabel = computed(() => {
    const point = this.point();
    if (!point) return '';
    if (point.kilometre.length > 0) return `km ${point.kilometre.join(', ')}`;
    if (point.localPositionMeters !== undefined) return `+${point.localPositionMeters} m`;
    return '';
  });

  protected setNumber(id: TimelinePointId, field: string, raw: string): void {
    if (raw.trim() === '') {
      this.applyPatch(
        id,
        field === 'value' ? { value: undefined, kilometre: [] } : { [field]: undefined },
      );
      return;
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    if (field !== 'value' && (!Number.isInteger(value) || value < 0)) return;
    this.applyPatch(id, field === 'value' ? { value, kilometre: [value] } : { [field]: value });
  }

  protected clear(): void {
    this.#store.selectTimelinePoint(null);
  }

  protected asServicePoint(point: TimelinePoint): ServicePointEntry {
    return point as ServicePointEntry;
  }
  protected asSignal(point: TimelinePoint): SignalEntry {
    return point as SignalEntry;
  }
  protected asBalise(point: TimelinePoint): BaliseEntry {
    return point as BaliseEntry;
  }
  protected asSpeedChange(point: TimelinePoint): SpeedChangeEntry {
    return point as SpeedChangeEntry;
  }
  protected asCurvePoint(point: TimelinePoint): CurvePointEntry {
    return point as CurvePointEntry;
  }
  protected asProtectionSection(point: TimelinePoint): ProtectionSectionEntry {
    return point as ProtectionSectionEntry;
  }

  protected applyPatch(id: TimelinePointId, patch: Record<string, unknown>): void {
    try {
      this.#store.updateTimelinePoint(
        id,
        patch as Parameters<FixtureStore['updateTimelinePoint']>[1],
      );
      this.error.set(null);
    } catch (error) {
      this.error.set(
        error instanceof Error ? error.message : 'Could not edit this imported point.',
      );
    }
  }

  protected labelForKind(kind: TimelinePoint['kind']): string {
    switch (kind) {
      case 'servicePoint':
        return 'Service point';
      case 'signal':
        return 'Signal';
      case 'balise':
        return 'Balise';
      case 'speedChange':
        return 'Speed change';
      case 'curvePoint':
        return 'Curve point';
      case 'protectionSection':
        return 'Protection section';
      case 'kilometreReference':
        return 'Kilometre reference';
    }
  }
}
