import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SbbButton, SbbMiniButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbNotification } from '@sbb-esta/lyne-angular/notification';
import { SbbTableWrapper } from '@sbb-esta/lyne-angular/table';
import { countSegmentProfileReferencesTo, type SegmentProfile } from '../../domain';
import { ReferenceInUseError, WorkspaceStore } from '../../data-access';

/** Draft row state used while a row is in edit mode. */
interface SegmentProfileDraft {
  readonly rowId: string;
  readonly originalId: string | null;
  readonly id: string;
  readonly majorVersion: string;
  readonly minorVersion: string;
  readonly name: string;
  readonly lengthMeters: string;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-segment-profile-library',
  templateUrl: './segment-profile-library.html',
  styleUrl: './segment-profile-library.scss',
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
export class SegmentProfileLibrary {
  readonly #store = inject(WorkspaceStore);
  readonly #draft = signal<SegmentProfileDraft | null>(null);
  readonly #error = signal<string | null>(null);

  protected readonly rows = computed(() =>
    this.#store.segmentProfiles().map((segmentProfile) => ({
      segmentProfile,
      referenceCount: countSegmentProfileReferencesTo(
        this.#store.journeyProfile(),
        segmentProfile.id ?? '',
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
      name: '',
      lengthMeters: '',
    });
  }

  protected startEdit(segmentProfile: SegmentProfile): void {
    this.#error.set(null);
    this.#draft.set({
      rowId: segmentProfile.id ?? '',
      originalId: segmentProfile.id ?? null,
      id: segmentProfile.id ?? '',
      majorVersion: segmentProfile.majorVersion ?? '',
      minorVersion: segmentProfile.minorVersion ?? '',
      name: segmentProfile.name ?? '',
      lengthMeters:
        segmentProfile.lengthMeters === undefined ? '' : String(segmentProfile.lengthMeters),
    });
  }

  protected updateDraft<K extends keyof SegmentProfileDraft>(
    key: K,
    value: SegmentProfileDraft[K],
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
    const trimmedId = draft.id.trim();
    if (!trimmedId) {
      this.#error.set('SP_ID is required.');
      return;
    }
    const length = draft.lengthMeters.trim();
    const lengthMeters = length === '' ? undefined : Number(length);
    if (lengthMeters !== undefined && !Number.isFinite(lengthMeters)) {
      this.#error.set('SP_Length must be a number.');
      return;
    }
    const patch: SegmentProfile = {
      id: trimmedId,
      majorVersion: optional(draft.majorVersion),
      minorVersion: optional(draft.minorVersion),
      name: optional(draft.name),
      lengthMeters,
    };
    try {
      if (draft.originalId === null) {
        this.#store.addSegmentProfile(patch);
      } else {
        this.#store.updateSegmentProfile(draft.originalId, patch);
      }
      this.#draft.set(null);
      this.#error.set(null);
    } catch (error) {
      this.#error.set(error instanceof Error ? error.message : 'Could not save SegmentProfile.');
    }
  }

  protected deleteRow(segmentProfile: SegmentProfile): void {
    if (!segmentProfile.id) return;
    try {
      this.#store.deleteSegmentProfile(segmentProfile.id);
      this.#error.set(null);
    } catch (error) {
      if (error instanceof ReferenceInUseError) {
        this.#error.set(error.message);
      } else {
        this.#error.set(
          error instanceof Error ? error.message : 'Could not delete SegmentProfile.',
        );
      }
    }
  }
}

function optional(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}
