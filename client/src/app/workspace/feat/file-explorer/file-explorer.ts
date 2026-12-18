import {
  afterRenderEffect,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { SbbButton, SbbMiniButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import {
  SbbDialog,
  SbbDialogActions,
  SbbDialogClose,
  SbbDialogContent,
  SbbDialogTitle,
} from '@sbb-esta/lyne-angular/dialog';
import { SbbPopover, SbbPopoverTrigger } from '@sbb-esta/lyne-angular/popover';
import { WorkspaceStore } from '../../data-access';
import type {
  CreateRefusal,
  JourneyFileRow,
  JourneyFileSetProblem,
  NewJourneyFiles,
  SegmentProfileIdentification,
} from '../../domain';
import { injectMessages } from '../../util';
import { AddJourneyFilesForm, type AddJourneyFilesPreset } from './ui/add-journey-files-form';
import { ExplorerToolbar } from './ui/explorer-toolbar';
import { JourneyFileDetails } from './ui/journey-file-details';
import { JourneyFileList } from './ui/journey-file-list';
import { UploadPreview } from './ui/upload-preview';

/** The result of the dialog button that confirms the clear. */
const CONFIRM_CLEAR = 'clear';

const NOTHING_PRESET: AddJourneyFilesPreset = {
  journeyProfile: false,
  trainCharacteristics: false,
  segmentProfiles: [],
};

/**
 * The lint rules about a file that the Journey file set lacks, and the file that Add JourneyFiles
 * creates for each.
 */
const CREATED_FOR_RULE: Readonly<Record<string, 'journeyProfile' | 'trainCharacteristics'>> = {
  'journey-profile-present': 'journeyProfile',
  'train-characteristics-present': 'trainCharacteristics',
};

/**
 * The FileExplorer: the JourneyFiles of the Journey file set, grouped by type, with the details of
 * one file next to the list. The user uploads files here through the UploadPreview, creates files
 * with the Add JourneyFiles flow, and clears the Journey file set after a confirmation.
 */
@Component({
  imports: [
    AddJourneyFilesForm,
    ExplorerToolbar,
    JourneyFileDetails,
    JourneyFileList,
    SbbButton,
    SbbDialog,
    SbbDialogActions,
    SbbDialogClose,
    SbbDialogContent,
    SbbDialogTitle,
    SbbMiniButton,
    SbbPopover,
    SbbPopoverTrigger,
    SbbSecondaryButton,
    UploadPreview,
  ],
  selector: 'app-file-explorer',
  host: {
    '[class.dragging]': 'dragging()',
    '(dragover)': 'allowDrop($event)',
    '(dragleave)': 'leave($event)',
    '(drop)': 'takeDrop($event)',
    '(document:keydown.escape)': 'closeDetails($event)',
    '(window:resize)': 'measureBody()',
  },
  styleUrl: './file-explorer.scss',
  templateUrl: './file-explorer.html',
})
export class FileExplorer {
  private readonly store = inject(WorkspaceStore);
  protected readonly m = injectMessages();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly uploadDialog = viewChild.required<SbbDialog>('uploadDialog');
  private readonly picker = viewChild.required<ElementRef<HTMLInputElement>>('picker');
  private readonly addDialog = viewChild.required<SbbDialog>('addDialog');
  private readonly body = viewChild<ElementRef<HTMLElement>>('body');

  protected readonly files = this.store.journeyFiles;
  protected readonly missing = this.store.missingSegmentProfiles;
  protected readonly uploadPreview = this.store.uploadPreview;
  protected readonly inventory = this.store.journeyFileSetInventory;
  protected readonly suggested = this.store.suggestedCompanyIds;
  protected readonly confirmClear = CONFIRM_CLEAR;
  protected readonly nothingPreset = NOTHING_PRESET;
  protected readonly newJourneyFileSetPreset: AddJourneyFilesPreset = {
    ...NOTHING_PRESET,
    journeyProfile: true,
    trainCharacteristics: true,
  };
  protected readonly random = secureRandom;

  protected readonly query = signal('');
  /** Whether files are dragged over the FileExplorer. */
  protected readonly dragging = signal(false);
  /**
   * The file name of the selected JourneyFile. Nothing once that file left the Journey file set.
   */
  protected readonly selected = linkedSignal<readonly JourneyFileRow[], string | undefined>({
    source: this.files,
    computation: (files, previous) =>
      files.some((file) => file.fileName === previous?.value) ? previous?.value : undefined,
  });
  /** What the Add JourneyFiles flow starts with, while it is open. */
  protected readonly adding = signal<AddJourneyFilesPreset | undefined>(undefined);
  /**
   * Whether the Add JourneyFiles flow opened on an empty Journey file set. Its title is New Journey
   * then.
   */
  private readonly addingToEmpty = signal(false);
  protected readonly addTitle = computed(() =>
    this.addingToEmpty()
      ? this.m().fileExplorer.newJourneyFileSet
      : this.m().fileExplorer.addJourneyFiles,
  );
  /** Whether the UploadPreview dialog closes because the staged upload is gone, not because the user closed it. */
  private uploadSettled = false;
  /** Why the store refused the last create of the open Add JourneyFiles flow. */
  protected readonly refusal = signal<CreateRefusal | undefined>(undefined);

  protected readonly selectedFile = computed(() =>
    this.files().find((file) => file.fileName === this.selected()),
  );
  protected readonly selectedProblems = computed(() =>
    this.store.lint().problems?.get(this.selected() ?? ''),
  );
  protected readonly selectedText = computed(
    () => this.store.journeyFileText(this.selected() ?? '') ?? '',
  );

  /**
   * What lint reports about the Journey file set as a whole. An empty Journey file set shows the
   * two ways to start instead.
   */
  protected readonly warnings = computed(() =>
    this.files().length === 0 ? [] : this.store.lint().journeyFileSetProblems,
  );

  constructor() {
    // The warnings and the toolbar above the body decide where it starts. An empty Journey file set
    // has the two ways to start as its body.
    afterRenderEffect(() => {
      this.selectedFile();
      this.warnings();
      this.measureBody();
    });
    effect(() => {
      if (this.uploadPreview()) {
        this.uploadDialog().open();
      } else if (this.uploadDialog().isOpen) {
        this.uploadSettled = true;
        this.uploadDialog().close();
      }
    });
    effect(() => {
      if (this.adding()) {
        this.addDialog().open();
      } else {
        this.addDialog().close();
      }
    });
  }

  /** A click on the selected file closes its details. */
  protected toggle(fileName: string): void {
    this.selected.update((selected) => (selected === fileName ? undefined : fileName));
  }

  /** Escape closes the details, unless the FileExplorer is hidden or one of its dialogs is open. */
  protected closeDetails(event: Event): void {
    const inDialog = event.target instanceof Element && event.target.closest('sbb-dialog');
    const dialogOpen = Array.from(
      this.host.nativeElement.querySelectorAll<HTMLElement & { isOpen: boolean }>('sbb-dialog'),
    ).some((dialog) => dialog.isOpen);
    if (!inDialog && !dialogOpen && this.host.nativeElement.offsetParent !== null) {
      this.selected.set(undefined);
    }
  }

  /** Tells the styles where the body starts in the page, so that it ends at the lower edge of the window. */
  protected measureBody(): void {
    const body = this.body()?.nativeElement;
    // The FileExplorer stays rendered but invisible while another view is current.
    if (body?.checkVisibility({ visibilityProperty: true })) {
      const top = body.getBoundingClientRect().top + window.scrollY;
      body.style.setProperty('--body-top', `${top}px`);
    }
  }

  /**
   * Opens the file picker, as the Upload button does. The JourneyView uploads a
   * TrainCharacteristics with it, and the UploadPreview opens over the JourneyView.
   */
  pickFiles(): void {
    this.picker().nativeElement.click();
  }

  /**
   * A picker closed without files ends an upload that the JourneyView started. An upload that is
   * already staged keeps its preview.
   */
  protected pickerCancelled(): void {
    if (!this.uploadPreview()) {
      this.store.discardUpload();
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

  /** Leaving the FileExplorer for one of its children is no leave. */
  protected leave(event: DragEvent): void {
    if (!this.host.nativeElement.contains(event.relatedTarget as Node | null)) {
      this.dragging.set(false);
    }
  }

  protected takeDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    this.stage(Array.from(event.dataTransfer?.files ?? []));
  }

  protected removeFromUpload(sourceIndex: number): void {
    this.store.removeFromUpload(sourceIndex);
  }

  protected confirmUpload(): void {
    void this.store.confirmUpload();
  }

  protected discardUpload(): void {
    this.store.discardUpload();
  }

  /**
   * The user who closes the dialog discards the staged upload. A dialog that closes after a confirm
   * or a cancel discards nothing, so that an upload that arrives meanwhile keeps its preview.
   */
  protected uploadDialogClosed(): void {
    if (!this.uploadSettled) {
      this.store.discardUpload();
    } else if (this.uploadPreview()) {
      this.uploadDialog().open();
    }
    this.uploadSettled = false;
  }

  protected openAdd(preset: AddJourneyFilesPreset): void {
    this.refusal.set(undefined);
    this.addingToEmpty.set(this.files().length === 0);
    this.adding.set(preset);
  }

  /** The file that Add JourneyFiles creates to resolve the warning, if it creates one. */
  protected createdFor({ ruleId }: JourneyFileSetProblem): AddJourneyFilesPreset | undefined {
    const file = CREATED_FOR_RULE[ruleId];
    return file && { ...NOTHING_PRESET, [file]: true };
  }

  protected addMissing(reference: SegmentProfileIdentification): void {
    this.openAdd({ ...NOTHING_PRESET, segmentProfiles: [reference] });
  }

  /** Creates the files and closes the flow, or keeps it open with the reason for the refusal. */
  protected create(request: NewJourneyFiles): void {
    const result = this.store.createJourneyFiles(request);
    if (result.ok) {
      this.adding.set(undefined);
    } else {
      this.refusal.set(result.refusal);
    }
  }

  protected clearDialogClosed(result: unknown): void {
    if (result === CONFIRM_CLEAR) {
      this.store.clear();
    }
  }

  private stage(files: readonly File[]): void {
    if (files.length > 0) {
      void this.store.stageUpload(files);
    }
  }
}

function secureRandom(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}
