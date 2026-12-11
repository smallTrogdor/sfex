import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import {
  SbbDialog,
  SbbDialogActions,
  SbbDialogClose,
  SbbDialogContent,
  SbbDialogTitle,
} from '@sbb-esta/lyne-angular/dialog';
import { SbbFileSelectorDropzone } from '@sbb-esta/lyne-angular/file-selector';
import type {
  SbbFileChangeEvent,
  SbbFileSelectorDropzoneElement,
} from '@sbb-esta/lyne-elements/file-selector.pure.js';
import { WorkspaceStore } from '../../data-access';
import { ImportSummary } from './ui/import-summary';

/** The result of the dialog button that confirms the clear. */
const CONFIRM_CLEAR = 'clear';

/**
 * Imports the files of one Journey. A large drop zone takes the first upload. Once a Journey is
 * loaded, a slim bar takes its place. Every upload adds its Journey files to the Journey, and the
 * clear action empties the Journey after the user confirms.
 */
@Component({
  imports: [
    ImportSummary,
    SbbButton,
    SbbDialog,
    SbbDialogActions,
    SbbDialogClose,
    SbbDialogContent,
    SbbDialogTitle,
    SbbFileSelectorDropzone,
    SbbSecondaryButton,
  ],
  selector: 'app-journey-upload',
  styleUrl: './journey-upload.scss',
  templateUrl: './journey-upload.html',
})
export class JourneyUpload {
  private readonly store = inject(WorkspaceStore);
  private readonly clearDialog = viewChild(SbbDialog);

  protected readonly journeyLoaded = this.store.journeyLoaded;
  protected readonly files = this.store.sourceFiles;
  protected readonly confirmClear = CONFIRM_CLEAR;
  /** Whether files are dragged over the bar. */
  protected readonly dragging = signal(false);

  protected readonly loadedLine = computed(() => {
    const trainNumber = this.store.trainNumber();
    const count = this.store.journeyFileCount();
    const journey = trainNumber ? `Train ${trainNumber}` : 'Journey';
    return `${journey} with ${count} ${count === 1 ? 'Journey file' : 'Journey files'}.`;
  });

  /**
   * Lyne lists the picked files in its shadow DOM and offers no way to hide that list. Emptying
   * the selector after each pick keeps the summary the only list of files.
   */
  protected takeFromDropzone(event: SbbFileChangeEvent): void {
    const files = [...event.files];
    (event.target as SbbFileSelectorDropzoneElement).files = [];
    this.upload(files);
  }

  protected allowDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  /** Leaving the bar for one of its children is no leave. */
  protected leaveBar(event: DragEvent): void {
    const bar = event.currentTarget as HTMLElement;
    if (!bar.contains(event.relatedTarget as Node | null)) {
      this.dragging.set(false);
    }
  }

  protected takeFromBar(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    this.upload(Array.from(event.dataTransfer?.files ?? []));
  }

  protected takeFromPicker(picker: HTMLInputElement): void {
    this.upload(Array.from(picker.files ?? []));
    picker.value = '';
  }

  /** Asks before clearing, because the clear removes every edit. */
  protected requestClear(): void {
    this.clearDialog()?.open();
  }

  protected clearDialogClosed(result: unknown): void {
    if (result === CONFIRM_CLEAR) {
      this.store.clear();
    }
  }

  private upload(files: readonly File[]): void {
    if (files.length > 0) {
      void this.store.upload(files);
    }
  }
}
