import { Component, inject } from '@angular/core';
import { SbbButton } from '@sbb-esta/lyne-angular/button';
import { saveArchive, WorkspaceStore } from '../../data-access';

@Component({
  imports: [SbbButton],
  selector: 'app-journey-export',
  template: `
    <sbb-button type="button" [disabled]="!journeyLoaded()" (click)="export()">
      Export zip file
    </sbb-button>
  `,
})
export class JourneyExport {
  private readonly store = inject(WorkspaceStore);

  protected readonly journeyLoaded = this.store.journeyLoaded;

  protected export(): void {
    saveArchive(this.store.exportArchive());
  }
}
