import { Component, inject, signal } from '@angular/core';
import { PrototypeSwitcher } from '../../../shared/ui/prototype-switcher';
import { prototypeSampleFiles } from './prototype-samples';
import { SbbHeader } from '@sbb-esta/lyne-angular/header';
import {
  SbbIconSidebar,
  SbbIconSidebarButton,
  SbbIconSidebarContainer,
  SbbIconSidebarContent,
} from '@sbb-esta/lyne-angular/icon-sidebar';
import { WorkspaceStore } from '../../data-access';
import { FileExplorer } from '../../feat/file-explorer';
import { JourneyReview } from '../../feat/journey-review';
import { JourneyView } from '../../feat/journey-view';

type View = 'files' | 'journey' | 'review';

/**
 * The workspace: the File explorer, the Journey view, and Review and export. The icon sidebar
 * opens each of them at any time. The three views stay mounted, so each keeps its state while
 * another one is current.
 */
@Component({
  imports: [
    FileExplorer,
    JourneyReview,
    JourneyView,
    PrototypeSwitcher,
    SbbHeader,
    SbbIconSidebar,
    SbbIconSidebarButton,
    SbbIconSidebarContainer,
    SbbIconSidebarContent,
  ],
  providers: [WorkspaceStore],
  selector: 'app-workspace-page',
  styleUrl: './workspace-page.scss',
  templateUrl: './workspace-page.html',
})
export class WorkspacePage {
  protected readonly entries: readonly {
    readonly view: View;
    readonly icon: string;
    readonly label: string;
  }[] = [
    { view: 'files', icon: 'document-text-small', label: 'File explorer' },
    { view: 'journey', icon: 'pen-small', label: 'Journey view' },
    { view: 'review', icon: 'download-small', label: 'Review and export' },
  ];
  /** The current view. Review compares the files only while it is the current one. */
  protected readonly view = signal<View>('files');

  /** PROTOTYPE: `?prototype=cards` loads a sample Journey and opens the Journey view. */
  protected readonly cardVariants = [
    { key: 'A', name: 'Cards, das_client typography' },
    { key: 'B', name: 'das_client table rows' },
    { key: 'C', name: 'Station cards, Signals on the line' },
  ];
  private readonly store = inject(WorkspaceStore);

  constructor() {
    if (new URLSearchParams(window.location.search).get('prototype') === 'cards') {
      void this.loadPrototypeSamples();
    }
  }

  private async loadPrototypeSamples(): Promise<void> {
    await this.store.stageUpload(prototypeSampleFiles());
    await this.store.confirmUpload();
    this.view.set('journey');
  }
}
