// PROTOTYPE, throwaway. Three variants of the file explorer, the first view of the workspace,
// switchable via `?variant=A|B|C`. All three share the upload dialog, which shows what an upload
// would do before anything enters the Journey. The Add Journey files flow is a dialog in A, a
// wizard in B and a form in the detail pane in C.
import { Component, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import {
  SbbDialog,
  SbbDialogActions,
  SbbDialogClose,
  SbbDialogContent,
  SbbDialogTitle,
} from '@sbb-esta/lyne-angular/dialog';
import { WorkspaceStore } from '../../data-access';
import { AddJourneyFiles } from './add-journey-files';
import { createFiles } from './create-files';
import type { AddPreset, AddRequest, JourneyWarning, VariantKey } from './explorer-model';
import { UploadPreview } from './upload-preview';
import { VariantA } from './variant-a';
import { VariantB } from './variant-b';
import { VariantC } from './variant-c';
import { VariantD } from './variant-d';

const CONFIRM_CLEAR = 'clear';

@Component({
  imports: [
    AddJourneyFiles,
    SbbButton,
    SbbDialog,
    SbbDialogActions,
    SbbDialogClose,
    SbbDialogContent,
    SbbDialogTitle,
    SbbSecondaryButton,
    UploadPreview,
    VariantA,
    VariantB,
    VariantC,
    VariantD,
  ],
  selector: 'app-prototype-file-explorer',
  host: {
    '[class.dragging]': 'dragging()',
    '(dragover)': 'allowDrop($event)',
    '(dragleave)': 'leave($event)',
    '(drop)': 'drop($event)',
  },
  styles: `
    :host {
      display: block;
      min-height: 60vh;
      border-radius: 1rem;
      outline: 2px dashed transparent;
      outline-offset: 0.75rem;
    }
    :host(.dragging) {
      outline-color: var(--sbb-color-primary);
    }
  `,
  template: `
    <input #picker type="file" multiple hidden (change)="takeFromPicker(picker)" />

    @switch (variant()) {
      @case ('B') {
        <app-variant-b
          [rows]="rows()"
          [references]="store.segmentReferences()"
          [warnings]="warnings()"
          [trainNumber]="store.trainNumber()"
          (pick)="picker.click()"
          (files)="stage($event)"
          (add)="adding.set($event)"
          (clear)="clearDialog.open()"
        />
      }
      @case ('C') {
        <app-variant-c
          [rows]="rows()"
          [references]="store.segmentReferences()"
          [warnings]="warnings()"
          [problems]="store.lint().problems"
          [textOf]="textOf"
          [trainNumber]="store.trainNumber()"
          [adding]="adding() !== undefined"
          (pick)="picker.click()"
          (files)="stage($event)"
          (add)="adding.set($event)"
          (clear)="clearDialog.open()"
        >
          @if (adding(); as preset) {
            <app-add-journey-files
              [preset]="preset"
              [hasJourneyProfile]="hasJourneyProfile()"
              [hasTrainCharacteristics]="hasTrainCharacteristics()"
              [suggested]="store.suggestedIds()"
              [existingSegments]="store.segmentProfiles().length"
              (create)="create($event)"
              (cancelled)="adding.set(undefined)"
            />
          }
        </app-variant-c>
      }
      @case ('A') {
        <app-variant-a
          [rows]="rows()"
          [references]="store.segmentReferences()"
          [warnings]="warnings()"
          (pick)="picker.click()"
          (add)="adding.set($event)"
          (clear)="clearDialog.open()"
        />
      }
      @default {
        <app-variant-d
          [rows]="rows()"
          [references]="store.segmentReferences()"
          [warnings]="warnings()"
          [problems]="store.lint().problems"
          [textOf]="textOf"
          (pick)="picker.click()"
          (add)="adding.set($event)"
          (clear)="clearDialog.open()"
        />
      }
    }

    <sbb-dialog #uploadDialog="sbbDialog" (close)="store.discardStaged()">
      <sbb-dialog-title>Upload files</sbb-dialog-title>
      <sbb-dialog-content>
        @if (store.stagedRows(); as staged) {
          <app-upload-preview
            [rows]="staged"
            (remove)="store.removeStaged($event)"
            (confirm)="store.confirmStaged()"
            (cancelled)="store.discardStaged()"
          />
        }
      </sbb-dialog-content>
    </sbb-dialog>

    <sbb-dialog #addDialog="sbbDialog" (close)="adding.set(undefined)">
      <sbb-dialog-title>
        {{ rows().length === 0 ? 'New Journey' : 'Add Journey files' }}
      </sbb-dialog-title>
      <sbb-dialog-content>
        @if (variant() !== 'C') {
          @if (adding(); as preset) {
            <app-add-journey-files
              [preset]="preset"
              [wizard]="variant() === 'B'"
              [hasJourneyProfile]="hasJourneyProfile()"
              [hasTrainCharacteristics]="hasTrainCharacteristics()"
              [suggested]="store.suggestedIds()"
              [existingSegments]="store.segmentProfiles().length"
              (create)="create($event)"
              (cancelled)="adding.set(undefined)"
            />
          }
        }
      </sbb-dialog-content>
    </sbb-dialog>

    <sbb-dialog #clearDialog="sbbDialog" (close)="clearClosed($event.result)">
      <sbb-dialog-title>Clear the Journey?</sbb-dialog-title>
      <sbb-dialog-content>
        <p>This removes every Journey file and every edit. It cannot be undone.</p>
      </sbb-dialog-content>
      <sbb-dialog-actions>
        <sbb-secondary-button size="m" sbb-dialog-close>Cancel</sbb-secondary-button>
        <sbb-button size="m" [sbb-dialog-close]="confirmClear">Clear</sbb-button>
      </sbb-dialog-actions>
    </sbb-dialog>
  `,
})
export class PrototypeFileExplorer {
  readonly variant = input.required<VariantKey>();

  protected readonly store = inject(WorkspaceStore);
  private readonly uploadDialog = viewChild.required<SbbDialog>('uploadDialog');
  private readonly addDialog = viewChild.required<SbbDialog>('addDialog');

  protected readonly confirmClear = CONFIRM_CLEAR;
  protected readonly dragging = signal(false);
  /** What the Add Journey files flow starts with, while it is open. */
  protected readonly adding = signal<AddPreset | undefined>(undefined);

  /** The Journey files of the Journey. Skipped files leave no row. */
  protected readonly rows = computed(() =>
    this.store.importRows().filter((row) => row.status === 'inJourney'),
  );
  protected readonly hasJourneyProfile = computed(() =>
    this.rows().some((row) => row.root === 'JourneyProfile'),
  );
  protected readonly hasTrainCharacteristics = computed(() =>
    this.rows().some((row) => row.root === 'TrainCharacteristics'),
  );

  /**
   * The Journey-wide warnings from lint. The one about a missing TrainCharacteristics is made up
   * here, because lint has no such rule before #115.
   */
  protected readonly warnings = computed<readonly JourneyWarning[]>(() => {
    if (this.rows().length === 0) {
      return [];
    }
    const fromLint = this.store
      .journeyProblems()
      .map(({ ruleId, message, hint }): JourneyWarning => ({
        message,
        hint,
        ...(ruleId === 'journey-profile-present' && { add: 'journeyProfile' as const }),
      }));
    return [
      ...fromLint,
      ...(this.hasTrainCharacteristics()
        ? []
        : [
            {
              message: 'The Journey has no TrainCharacteristics.',
              hint: 'Upload one or create one with Add Journey files.',
              add: 'trainCharacteristics' as const,
            },
          ]),
    ];
  });

  protected readonly textOf = (fileName: string): string | undefined =>
    this.store.reviewTexts(fileName)?.after;

  constructor() {
    effect(() => {
      if (this.store.stagedRows()) {
        this.uploadDialog().open();
      } else {
        this.uploadDialog().close();
      }
    });
    effect(() => {
      if (this.adding() && this.variant() !== 'C') {
        this.addDialog().open();
      } else {
        this.addDialog().close();
      }
    });
  }

  protected stage(files: readonly File[]): void {
    if (files.length > 0) {
      void this.store.stageUpload(files);
    }
  }

  protected takeFromPicker(picker: HTMLInputElement): void {
    this.stage(Array.from(picker.files ?? []));
    picker.value = '';
  }

  protected allowDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  protected leave(event: DragEvent): void {
    const host = event.currentTarget as HTMLElement;
    if (!host.contains(event.relatedTarget as Node | null)) {
      this.dragging.set(false);
    }
  }

  protected drop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    this.stage(Array.from(event.dataTransfer?.files ?? []));
  }

  protected clearClosed(result: unknown): void {
    if (result === CONFIRM_CLEAR) {
      this.store.clear();
    }
  }

  /** Creates the files and adds them like an upload. An existing JourneyProfile gets a reference to each new SegmentProfile. */
  protected async create(request: AddRequest): Promise<void> {
    const hadJourneyProfile = this.hasJourneyProfile();
    const files = createFiles(request, this.store.segmentProfiles());
    this.adding.set(undefined);
    await this.store.upload(files);
    if (hadJourneyProfile) {
      this.store.appendSegmentProfileReferences(
        request.segments.map(({ id }) => ({ id, imId: request.imId })),
      );
    }
  }
}
