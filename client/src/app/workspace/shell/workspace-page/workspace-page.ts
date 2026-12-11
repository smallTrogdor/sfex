import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { SbbHeader } from '@sbb-esta/lyne-angular/header';
import {
  SbbIconSidebar,
  SbbIconSidebarButton,
  SbbIconSidebarContainer,
  SbbIconSidebarContent,
} from '@sbb-esta/lyne-angular/icon-sidebar';
import { WorkspaceStore } from '../../data-access';
import { JourneyReview } from '../../feat/journey-review';
import { JourneyView } from '../../feat/journey-view';
import {
  loadSample,
  PrototypeBar,
  PrototypeFileExplorer,
  VARIANTS,
  type SampleKind,
  type VariantKey,
} from '../../feat/prototype-file-explorer';

type View = 'files' | 'edit' | 'review';

/**
 * PROTOTYPE: the workspace with an icon sidebar in place of the stepper. Its three entries are
 * the file explorer, the Journey view, and Review and export.
 */
@Component({
  imports: [
    JourneyReview,
    JourneyView,
    PrototypeBar,
    PrototypeFileExplorer,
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
  private readonly store = inject(WorkspaceStore);
  private readonly router = inject(Router);
  private readonly queryParams = toSignal(inject(ActivatedRoute).queryParamMap);

  protected readonly views: readonly {
    readonly view: View;
    readonly icon: string;
    readonly label: string;
  }[] = [
    { view: 'files', icon: 'document-text-small', label: 'Journey files' },
    { view: 'edit', icon: 'pen-small', label: 'Edit the Journey' },
    { view: 'review', icon: 'download-small', label: 'Review and export' },
  ];
  protected readonly view = signal<View>('files');

  protected readonly variant = computed<VariantKey>(() => {
    const key = this.queryParams()?.get('variant');
    return VARIANTS.find((variant) => variant.key === key)?.key ?? 'A';
  });

  protected setVariant(variant: VariantKey): void {
    void this.router.navigate([], {
      queryParams: { variant },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected loadSample(kind: SampleKind): void {
    this.view.set('files');
    void loadSample(this.store, kind);
  }
}
