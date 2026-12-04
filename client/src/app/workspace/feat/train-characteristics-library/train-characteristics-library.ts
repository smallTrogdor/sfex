import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SbbButton, SbbMiniButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbNotification } from '@sbb-esta/lyne-angular/notification';
import { SbbTableWrapper } from '@sbb-esta/lyne-angular/table';
import { countTrainCharacteristicsReferencesTo, type TrainCharacteristics } from '../../domain';
import { ReferenceInUseError, WorkspaceStore } from '../../data-access';

interface TrainCharacteristicsDraft {
  readonly rowId: string;
  readonly originalId: string | null;
  readonly id: string;
  readonly majorVersion: string;
  readonly minorVersion: string;
  readonly datePublished: string;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-train-characteristics-library',
  templateUrl: './train-characteristics-library.html',
  styleUrl: './train-characteristics-library.scss',
  imports: [
    FormsModule,
    NgTemplateOutlet,
    SbbButton,
    SbbFormField,
    SbbMiniButton,
    SbbNotification,
    SbbSecondaryButton,
    SbbTableWrapper,
  ],
})
export class TrainCharacteristicsLibrary {
  readonly #store = inject(WorkspaceStore);
  readonly #draft = signal<TrainCharacteristicsDraft | null>(null);
  readonly #error = signal<string | null>(null);

  protected readonly rows = computed(() =>
    this.#store.trainCharacteristics().map((trainCharacteristics) => ({
      trainCharacteristics,
      referenceCount: countTrainCharacteristicsReferencesTo(
        this.#store.journeyProfile(),
        trainCharacteristics.id ?? '',
      ),
    })),
  );

  protected readonly draft = this.#draft.asReadonly();
  protected readonly error = this.#error.asReadonly();

  protected isEditing(id: string | undefined): boolean {
    const draft = this.#draft();
    return draft !== null && draft.originalId === (id ?? null);
  }

  protected startAdd(): void {
    this.#error.set(null);
    this.#draft.set({
      rowId: 'new',
      originalId: null,
      id: '',
      majorVersion: '',
      minorVersion: '',
      datePublished: '',
    });
  }

  protected startEdit(tc: TrainCharacteristics): void {
    this.#error.set(null);
    this.#draft.set({
      rowId: tc.id ?? '',
      originalId: tc.id ?? null,
      id: tc.id ?? '',
      majorVersion: tc.majorVersion ?? '',
      minorVersion: tc.minorVersion ?? '',
      datePublished: tc.datePublished ?? '',
    });
  }

  protected updateDraft<K extends keyof TrainCharacteristicsDraft>(
    key: K,
    value: TrainCharacteristicsDraft[K],
  ): void {
    const draft = this.#draft();
    if (!draft) return;
    this.#draft.set({ ...draft, [key]: value });
  }

  protected cancelDraft(): void {
    this.#draft.set(null);
    this.#error.set(null);
  }

  protected saveDraft(): void {
    const draft = this.#draft();
    if (!draft) return;
    const id = draft.id.trim();
    if (!id) {
      this.#error.set('TC_ID is required.');
      return;
    }
    // Patch only identity fields; untouched opaque payload must survive updates.
    const patch: Partial<TrainCharacteristics> = {
      id,
      majorVersion: optional(draft.majorVersion),
      minorVersion: optional(draft.minorVersion),
      datePublished: optional(draft.datePublished),
    };
    try {
      if (draft.originalId === null) {
        this.#store.addTrainCharacteristics(patch as TrainCharacteristics);
      } else {
        this.#store.updateTrainCharacteristics(draft.originalId, patch);
      }
      this.#draft.set(null);
      this.#error.set(null);
    } catch (error) {
      this.#error.set(
        error instanceof Error ? error.message : 'Could not save TrainCharacteristics.',
      );
    }
  }

  protected deleteRow(tc: TrainCharacteristics): void {
    if (!tc.id) return;
    try {
      this.#store.deleteTrainCharacteristics(tc.id);
      this.#error.set(null);
    } catch (error) {
      if (error instanceof ReferenceInUseError) {
        this.#error.set(error.message);
      } else {
        this.#error.set(
          error instanceof Error ? error.message : 'Could not delete TrainCharacteristics.',
        );
      }
    }
  }
}

function optional(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}
