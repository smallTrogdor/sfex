import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SbbButton, SbbMiniButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbNotification } from '@sbb-esta/lyne-angular/notification';
import type { SegmentProfileReference, TrainCharacteristicsRef } from '../../domain';
import { WorkspaceStore } from '../../data-access';

interface TrainCharacteristicsRefDraft {
  readonly refIndex: number | null;
  readonly targetId: string;
  readonly majorVersion: string;
  readonly minorVersion: string;
  readonly location: string;
  readonly trainLength: string;
  readonly trainWeight: string;
  readonly trainMaxSpeed: string;
}

interface TcRefEditorState {
  readonly sprIndex: number;
  readonly draft: TrainCharacteristicsRefDraft;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-route-editor',
  templateUrl: './route-editor.html',
  styleUrl: './route-editor.scss',
  imports: [
    FormsModule,
    NgTemplateOutlet,
    SbbButton,
    SbbFormField,
    SbbMiniButton,
    SbbNotification,
    SbbSecondaryButton,
  ],
})
export class RouteEditor {
  readonly #store = inject(WorkspaceStore);
  readonly #expanded = signal<ReadonlySet<number>>(new Set());
  readonly #editor = signal<TcRefEditorState | null>(null);
  readonly #error = signal<string | null>(null);

  protected readonly references = this.#store.segmentProfileReferences;
  protected readonly segmentProfiles = this.#store.segmentProfiles;
  protected readonly trainCharacteristics = this.#store.trainCharacteristics;
  protected readonly editor = this.#editor.asReadonly();
  protected readonly error = this.#error.asReadonly();
  protected readonly isEmpty = computed(() => this.references().length === 0);

  protected isExpanded(sprIndex: number): boolean {
    return this.#expanded().has(sprIndex);
  }

  protected toggleExpanded(sprIndex: number): void {
    this.#expanded.update((set) => {
      const next = new Set(set);
      if (next.has(sprIndex)) next.delete(sprIndex);
      else next.add(sprIndex);
      return next;
    });
  }

  protected appendReference(): void {
    const first = this.segmentProfiles()[0];
    this.#store.appendSegmentProfileReference(first?.id ?? '');
    this.#error.set(null);
  }

  protected changeTarget(sprIndex: number, targetId: string): void {
    try {
      this.#store.changeSegmentProfileReferenceTarget(sprIndex, targetId);
    } catch (error) {
      this.#error.set(error instanceof Error ? error.message : 'Could not change SP target.');
    }
  }

  protected setDirection(sprIndex: number, direction: string): void {
    try {
      this.#store.updateSegmentProfileReference(sprIndex, {
        direction: direction === '' ? undefined : direction,
      });
    } catch (error) {
      this.#error.set(error instanceof Error ? error.message : 'Could not update SP_Direction.');
    }
  }

  protected moveReference(sprIndex: number, delta: number): void {
    try {
      this.#store.moveSegmentProfileReference(sprIndex, delta);
    } catch (error) {
      this.#error.set(error instanceof Error ? error.message : 'Could not reorder reference.');
    }
  }

  protected removeReference(sprIndex: number): void {
    try {
      this.#store.removeSegmentProfileReference(sprIndex);
      this.#error.set(null);
      // Keep the expansion state coherent after a removal.
      this.#expanded.update((set) => {
        const next = new Set<number>();
        for (const value of set) {
          if (value === sprIndex) continue;
          next.add(value > sprIndex ? value - 1 : value);
        }
        return next;
      });
      const current = this.#editor();
      if (current?.sprIndex === sprIndex) this.#editor.set(null);
    } catch (error) {
      this.#error.set(error instanceof Error ? error.message : 'Could not remove reference.');
    }
  }

  protected onKey(event: KeyboardEvent, sprIndex: number): void {
    // Keyboard shortcut per ticket 060: Alt+ArrowUp/Down reorders;
    // Delete removes when no inline editor is active.
    if (event.altKey && event.key === 'ArrowUp') {
      event.preventDefault();
      this.moveReference(sprIndex, -1);
    } else if (event.altKey && event.key === 'ArrowDown') {
      event.preventDefault();
      this.moveReference(sprIndex, 1);
    } else if (event.key === 'Delete' && this.#editor() === null) {
      event.preventDefault();
      this.removeReference(sprIndex);
    }
  }

  protected startAddTcRef(sprIndex: number): void {
    this.#error.set(null);
    this.#editor.set({
      sprIndex,
      draft: {
        refIndex: null,
        targetId: this.trainCharacteristics()[0]?.id ?? '',
        majorVersion: '',
        minorVersion: '',
        location: '',
        trainLength: '',
        trainWeight: '',
        trainMaxSpeed: '',
      },
    });
    this.#expanded.update((set) => {
      if (set.has(sprIndex)) return set;
      const next = new Set(set);
      next.add(sprIndex);
      return next;
    });
  }

  protected startEditTcRef(sprIndex: number, refIndex: number): void {
    const ref = this.references()[sprIndex]?.trainCharacteristicsRefs[refIndex];
    if (!ref) return;
    this.#error.set(null);
    this.#editor.set({
      sprIndex,
      draft: {
        refIndex,
        targetId: ref.targetId ?? '',
        majorVersion: ref.majorVersion ?? '',
        minorVersion: ref.minorVersion ?? '',
        location: ref.location ?? '',
        trainLength: ref.trainLength === undefined ? '' : String(ref.trainLength),
        trainWeight: ref.trainWeight === undefined ? '' : String(ref.trainWeight),
        trainMaxSpeed: ref.trainMaxSpeed === undefined ? '' : String(ref.trainMaxSpeed),
      },
    });
  }

  protected updateDraft<K extends keyof TrainCharacteristicsRefDraft>(
    key: K,
    value: TrainCharacteristicsRefDraft[K],
  ): void {
    const state = this.#editor();
    if (!state) return;
    this.#editor.set({ ...state, draft: { ...state.draft, [key]: value } });
  }

  protected cancelDraft(): void {
    this.#editor.set(null);
  }

  protected saveDraft(): void {
    const state = this.#editor();
    if (!state) return;
    const { sprIndex, draft } = state;
    const targetId = draft.targetId.trim();
    if (!targetId) {
      this.#error.set('TC_ID is required on a TrainCharacteristicsRef.');
      return;
    }
    const patch: TrainCharacteristicsRef = {
      targetId,
      majorVersion: optional(draft.majorVersion),
      minorVersion: optional(draft.minorVersion),
      location: optional(draft.location),
      trainLength: parsePositiveInt(draft.trainLength),
      trainWeight: parsePositiveInt(draft.trainWeight),
      trainMaxSpeed: parsePositiveInt(draft.trainMaxSpeed),
    };
    try {
      if (draft.refIndex === null) {
        this.#store.addTrainCharacteristicsRef(sprIndex, patch);
      } else {
        this.#store.updateTrainCharacteristicsRef(sprIndex, draft.refIndex, patch);
      }
      this.#editor.set(null);
      this.#error.set(null);
    } catch (error) {
      this.#error.set(
        error instanceof Error ? error.message : 'Could not save TrainCharacteristicsRef.',
      );
    }
  }

  protected removeTcRef(sprIndex: number, refIndex: number): void {
    try {
      this.#store.removeTrainCharacteristicsRef(sprIndex, refIndex);
      this.#error.set(null);
    } catch (error) {
      this.#error.set(
        error instanceof Error ? error.message : 'Could not remove TrainCharacteristicsRef.',
      );
    }
  }

  protected moveTcRef(sprIndex: number, refIndex: number, delta: number): void {
    try {
      this.#store.moveTrainCharacteristicsRef(sprIndex, refIndex, delta);
    } catch (error) {
      this.#error.set(
        error instanceof Error ? error.message : 'Could not reorder TrainCharacteristicsRef.',
      );
    }
  }

  protected isEditingTcRef(sprIndex: number, refIndex: number | null): boolean {
    const state = this.#editor();
    if (!state) return false;
    return state.sprIndex === sprIndex && state.draft.refIndex === refIndex;
  }

  protected segmentProfileSummary(reference: SegmentProfileReference): string {
    const sp = this.segmentProfiles().find((candidate) => candidate.id === reference.targetId);
    if (!sp) return reference.targetId ?? '';
    const parts = [sp.name, versionSuffix(sp.majorVersion, sp.minorVersion)].filter(Boolean);
    return parts.length > 0 ? parts.join(' ') : (sp.id ?? '');
  }
}

function optional(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

function parsePositiveInt(value: string): number | undefined {
  const trimmed = value.trim();
  if (trimmed === '') return undefined;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function versionSuffix(major: string | undefined, minor: string | undefined): string {
  if (!major && !minor) return '';
  return `v${major ?? '?'}.${minor ?? '?'}`;
}
