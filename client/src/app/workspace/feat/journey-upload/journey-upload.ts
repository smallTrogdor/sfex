import { Component, computed, inject } from '@angular/core';
import { SbbFileSelector } from '@sbb-esta/lyne-angular/file-selector';
import { SbbNotification } from '@sbb-esta/lyne-angular/notification';
import { WorkspaceStore, type SkippedFile } from '../../data-access';

@Component({
  imports: [SbbFileSelector, SbbNotification],
  selector: 'app-journey-upload',
  styleUrl: './journey-upload.scss',
  templateUrl: './journey-upload.html',
})
export class JourneyUpload {
  private readonly store = inject(WorkspaceStore);

  protected readonly notices = computed(() => this.store.skippedFiles().map(describeSkippedFile));

  protected upload(files: readonly File[]): void {
    void this.store.upload(files);
  }
}

function describeSkippedFile(file: SkippedFile): string {
  switch (file.reason) {
    case 'notWellFormed':
      return `${file.fileName} was skipped because it is not well-formed XML.`;
    case 'unsupportedRoot':
      return `${file.fileName} was skipped because its root is ${file.root}, not JourneyProfile, SegmentProfile or TrainCharacteristics.`;
  }
}
