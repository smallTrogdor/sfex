import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { SbbButton } from '@sbb-esta/lyne-angular/button';
import { SbbIcon } from '@sbb-esta/lyne-angular/icon';
import { SbbTab, SbbTabGroup, SbbTabLabel } from '@sbb-esta/lyne-angular/tabs';
import { PrototypeSwitcher } from '../../../shared/ui/prototype-switcher';
import { prototypeVariant } from '../../../shared/util';
import {
  PrototypeTcEmpty,
  PrototypeTcVariantA,
  PrototypeTcVariantB,
} from '../../feat/prototype-train-characteristics';
import type { TcEdit } from '../../feat/prototype-train-characteristics/fields';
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
 * another one is current.
 */
@Component({
  imports: [
    FileExplorer,
    JourneyReview,
    JourneyView,
    LanguageSelect,
    PrototypeSwitcher,
    PrototypeTcEmpty,
    PrototypeTcVariantA,
    PrototypeTcVariantB,
    SbbButton,
    SbbHeader,
    SbbIcon,
    SbbTab,
    SbbTabGroup,
    SbbTabLabel,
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

  // PROTOTYPE (TC tab) ---------------------------------------------------------------------------
  protected readonly store = inject(WorkspaceStore);
  protected readonly explorer = viewChild.required(FileExplorer);
  protected readonly variant = prototypeVariant;
  private readonly params = new URLSearchParams(window.location.search);
  /** `?prototype=tc` loads the TMS VAD sample and opens the Journey view. */
  protected readonly prototype = this.params.get('prototype') === 'tc';
  /** `&scenario=` one, two, none or nojourney. */
  protected readonly scenario = this.params.get('scenario') ?? 'one';
  protected readonly scenarios = ['one', 'two', 'none', 'nojourney'];
  protected readonly variants = [
    { key: 'A', name: 'editable form cards' },
    { key: 'B', name: 'figure sheets, edit in the side panel' },
  ];
  /** Which tab of the Journey view is current. */
  protected readonly tab = signal(this.params.get('tab') === 'tc' ? 1 : 0);

  constructor() {
    if (this.prototype) {
      this.view.set('journey');
      if (this.scenario !== 'nojourney') {
        void this.loadPrototypeSamples();
      }
    }
  }

  protected setScenario(scenario: string): void {
    const url = new URL(window.location.href);
    url.searchParams.set('scenario', scenario);
    url.searchParams.set('tab', 'tc');
    window.location.href = url.toString();
  }

  protected editTc({ fileName, field, value }: TcEdit): void {
    this.store.setTrainCharacteristicsField(fileName, field, value);
  }

  private async loadPrototypeSamples(): Promise<void> {
    const texts = (await (await fetch('prototype-tc.json')).json()) as Record<string, string>;
    let entries = Object.entries(texts);
    if (this.scenario === 'none') {
      entries = entries.filter(([name]) => !name.startsWith('TC_'));
    }
    if (this.scenario === 'two') {
      entries.push([
        'TC_TC_k3Jd9QpL2xVb7Zr0WmYt_v0.0.xml',
        '<?xml version="1.0"?>\n<TrainCharacteristics TC_ID="TC_k3Jd9QpL2xVb7Zr0WmYt" TC_VersionMajor="0" TC_VersionMinor="0">\n  <TC_RU_ID>0085</TC_RU_ID>\n  <TC_Features/>\n</TrainCharacteristics>\n',
      ]);
    }
    const files = entries.map(([name, text]) => new File([text], name, { type: 'application/xml' }));
    await this.store.stageUpload(files);
    await this.store.confirmUpload();
  }
}
