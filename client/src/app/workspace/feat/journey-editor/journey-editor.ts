// PROTOTYPE (prototype/xml-projection): the Journey view and the Segment view over the imported files.

import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { WorkspaceStore, type JourneyDropItem } from '../../data-access';
import type { JourneyRow, ServicePointChanges } from '../../domain';
import { ServicePointForm } from './ui/service-point-form';
import { SignalForm } from './ui/signal-form';
import { XmlChanges } from './ui/xml-changes';

type View = 'journey' | 'segment';

const STOP_LABELS: Readonly<Record<string, string>> = {
  Stopping_Point: 'Stop',
  Skipped_Stopping_Point: 'Skip',
  Passing_Point: 'Pass',
};

@Component({
  imports: [
    CdkDrag,
    CdkDropList,
    CdkDropListGroup,
    NgTemplateOutlet,
    SbbButton,
    SbbSecondaryButton,
    ServicePointForm,
    SignalForm,
    XmlChanges,
  ],
  selector: 'app-journey-editor',
  styleUrl: './journey-editor.scss',
  templateUrl: './journey-editor.html',
})
export class JourneyEditor {
  protected readonly store = inject(WorkspaceStore);
  protected readonly view = signal<View>('journey');
  protected readonly selectedKey = signal<string | undefined>(undefined);
  protected readonly selected = computed(() =>
    this.store.projection().rows.find((row) => row.key === this.selectedKey()),
  );
  protected readonly newItems: readonly { item: JourneyDropItem; label: string }[] = [
    { item: { type: 'newServicePoint' }, label: 'New Service Point' },
    { item: { type: 'newSignal' }, label: 'New Signal' },
  ];
  protected readonly nothingEnters = () => false;

  protected onFilesChosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    void this.store.importFiles(Array.from(input.files ?? []));
    input.value = '';
    this.selectedKey.set(undefined);
  }

  protected loadSamples(): void {
    void this.store.loadSamples();
    this.selectedKey.set(undefined);
  }

  protected rowItem(row: JourneyRow): JourneyDropItem {
    return { type: 'row', key: row.key };
  }

  /** The neighbours are the rows around the drop point, without the dragged row. */
  protected onJourneyDrop(event: CdkDragDrop<unknown, unknown, JourneyDropItem>): void {
    const item = event.item.data;
    if (event.previousContainer === event.container && event.previousIndex === event.currentIndex) {
      return;
    }
    const remaining = this.store
      .projection()
      .rows.filter((row) => item.type !== 'row' || row.key !== item.key);
    const above = remaining[event.currentIndex - 1];
    const below = remaining[event.currentIndex];
    this.store.dropInJourney(item, above?.key, below?.key);
  }

  protected onSegmentDrop(event: CdkDragDrop<number, number, JourneyDropItem>): void {
    const item = event.item.data;
    if (event.previousContainer !== event.container && item.type === 'row') {
      this.store.assignToSegment(item.key, event.container.data);
    }
  }

  protected saveServicePoint(key: string, changes: ServicePointChanges): void {
    this.store.updateServicePoint(key, changes);
  }

  protected saveSignal(key: string, functions: readonly string[]): void {
    this.store.updateSignalFunctions(key, functions);
  }

  protected stopLabel(value: string | undefined): string {
    return value ? (STOP_LABELS[value] ?? value) : '';
  }
}
