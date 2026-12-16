import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { SbbButton } from '@sbb-esta/lyne-angular/button';
import { SbbIcon } from '@sbb-esta/lyne-angular/icon';
import { SbbHeader } from '@sbb-esta/lyne-angular/header';
import {
  SbbIconSidebar,
  SbbIconSidebarButton,
  SbbIconSidebarContainer,
  SbbIconSidebarContent,
} from '@sbb-esta/lyne-angular/icon-sidebar';
import { LanguageSelect } from '../../../shared/ui/language-select';
import { LanguageStore } from '../../../shared/util';
import { WorkspaceStore, type TrainCharacteristicsRange } from '../../data-access';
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
    SbbButton,
    SbbHeader,
    SbbIcon,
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
  private readonly params = new URLSearchParams(window.location.search);
  /** `?prototype=tc` loads the TMS VAD sample and opens the Journey view. */
  protected readonly prototype = this.params.get('prototype') === 'tc';
  /** `&scenario=`, see loadPrototypeSamples. */
  protected readonly scenario = this.params.get('scenario') ?? 'one';
  protected readonly scenarios = ['one', 'late', 'shared', 'unresolved', 'none', 'nojourney'];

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
    url.searchParams.set('tc', 'on');
    window.location.href = url.toString();
  }

  /** Creates the missing TrainCharacteristics of an unresolved range with its TC_ID. */
  protected createTc(range: TrainCharacteristicsRange): void {
    this.store.createJourneyFiles({
      trainCharacteristicsId: range.id,
      segmentProfiles: [],
      imId: '',
      ruId: range.ruId || '0085',
    });
  }

  /**
   * one: the TMS VAD sample, one ref on the first SegmentProfileReference.
   * late: the ref moves to the 40th SegmentProfileReference, so the Rows before it have no line.
   * shared: refs to TC A on the 1st, TC B on the 60th and TC A again on the 200th.
   * unresolved: the TrainCharacteristics file is missing.
   * none: the JourneyProfile has no ref.
   */
  private async loadPrototypeSamples(): Promise<void> {
    const texts = (await (await fetch('prototype-tc.json')).json()) as Record<string, string>;
    const entries = Object.entries(texts)
      .filter(([name]) => this.scenario !== 'unresolved' || !name.startsWith('TC_'))
      .map(([name, text]) => [name, name.startsWith('JP_') ? this.adjustJourneyProfile(text) : text]);
    if (this.scenario === 'shared') {
      entries.push([
        'TC_G-110-100-520_v0.0.xml',
        '<?xml version="1.0"?>\n<TrainCharacteristics TC_VersionMajor="0" TC_ID="G|110|100|520">\n  <TC_RU_ID>0085</TC_RU_ID>\n  <TC_Features trainLength="520" trainMaxSpeed="100" brakedWeightPercentage="110" trainCategoryCode="G"/>\n</TrainCharacteristics>\n',
      ]);
    }
    const files = entries.map(([name, text]) => new File([text], name, { type: 'application/xml' }));
    await this.store.stageUpload(files);
    await this.store.confirmUpload();
  }

  private adjustJourneyProfile(text: string): string {
    if (this.scenario === 'one' || this.scenario === 'unresolved') {
      return text;
    }
    const xml = new DOMParser().parseFromString(text, 'application/xml');
    const references = Array.from(xml.getElementsByTagName('SegmentProfileReference'));
    const ref = xml.getElementsByTagName('TrainCharacteristicsRef')[0];
    ref.remove();
    const put = (index: number, id: string) => {
      const copy = ref.cloneNode(true) as Element;
      copy.setAttribute('TC_ID', id);
      const zone = references[index];
      zone.appendChild(copy);
    };
    if (this.scenario === 'late') {
      put(39, 'R|150|200|401');
    } else if (this.scenario === 'shared') {
      put(0, 'R|150|200|401');
      put(59, 'G|110|100|520');
      put(199, 'R|150|200|401');
    }
    return '<?xml version="1.0"?>\n' + new XMLSerializer().serializeToString(xml.documentElement);
  }
}
