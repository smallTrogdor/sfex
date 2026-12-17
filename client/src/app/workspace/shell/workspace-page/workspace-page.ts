import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { SbbHeader } from '@sbb-esta/lyne-angular/header';
import {
  SbbIconSidebar,
  SbbIconSidebarButton,
  SbbIconSidebarContainer,
  SbbIconSidebarContent,
} from '@sbb-esta/lyne-angular/icon-sidebar';
import { LanguageSelect } from '../../../shared/ui/language-select';
import { LanguageStore } from '../../../shared/util';
import { WorkspaceStore } from '../../data-access';
import { FileExplorer } from '../../feat/file-explorer';
import { JourneyReview } from '../../feat/journey-review';
import { JourneyView } from '../../feat/journey-view';
import { injectMessages } from '../../util';

type View = 'files' | 'journey' | 'review';

/**
 * The workspace: the File explorer, the Journey view, and Review and export. The icon sidebar
 * opens each of them at any time. The three views stay mounted, so each keeps its state while
 * another one is current. The File explorer stays rendered off stage, so that its dialogs open over
 * the Journey view.
 */
@Component({
  imports: [
    FileExplorer,
    JourneyReview,
    JourneyView,
    LanguageSelect,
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
  protected readonly languages = inject(LanguageStore);
  protected readonly m = injectMessages();

  protected readonly entries = computed<
    readonly { readonly view: View; readonly icon: string; readonly label: string }[]
  >(() => {
    const { fileExplorer, journeyView, review } = this.m().shell;
    return [
      { view: 'files', icon: 'document-text-small', label: fileExplorer },
      { view: 'journey', icon: 'pen-small', label: journeyView },
      { view: 'review', icon: 'download-small', label: review },
    ];
  });
  /** The current view. Review compares the files only while it is the current one. */
  protected readonly view = signal<View>('files');
  /** The Journey view uploads a TrainCharacteristics through the file picker of the File explorer. */
  protected readonly fileExplorer = viewChild.required(FileExplorer);
}
