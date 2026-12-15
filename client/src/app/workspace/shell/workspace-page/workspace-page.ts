import { Component, computed, inject, signal } from '@angular/core';
import { SbbHeader } from '@sbb-esta/lyne-angular/header';
import {
  SbbIconSidebar,
  SbbIconSidebarButton,
  SbbIconSidebarContainer,
  SbbIconSidebarContent,
} from '@sbb-esta/lyne-angular/icon-sidebar';
import { LanguageSelect } from '../../../shared/ui/language-select';
import { PrototypeSwitcher } from '../../../shared/ui/prototype-switcher';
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
 * another one is current.
 */
@Component({
  imports: [
    FileExplorer,
    JourneyReview,
    JourneyView,
    LanguageSelect,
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

  /** PROTOTYPE (#142): `?prototype=times` loads the TMS VAD sample and opens the Journey view. */
  protected readonly prototype =
    new URLSearchParams(window.location.search).get('prototype') === 'times';
  protected readonly variants = [
    { key: 'A', name: 'planned beside the time when it differs, edit in a sidebar tab' },
    { key: 'B', name: 'planned column under a header, edit under the Row' },
    { key: 'C', name: 'difference chip and small seconds, edit in one sidebar form' },
  ];
  private readonly store = inject(WorkspaceStore);

  constructor() {
    if (this.prototype) {
      void this.loadPrototypeSamples();
    }
  }

  private async loadPrototypeSamples(): Promise<void> {
    const texts = (await (await fetch('prototype-times.json')).json()) as Record<string, string>;
    const files = Object.entries(texts).map(
      ([name, text]) => new File([text], name, { type: 'application/xml' }),
    );
    await this.store.stageUpload(files);
    await this.store.confirmUpload();
    this.view.set('journey');
  }
}
