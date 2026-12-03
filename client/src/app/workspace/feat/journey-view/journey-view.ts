import { Component, inject } from '@angular/core';
import { SbbTableWrapper } from '@sbb-esta/lyne-angular/table';
import { WorkspaceStore } from '../../data-access';

const STOP_SKIP_PASS_LABELS: Readonly<Record<string, string>> = {
  Stopping_Point: 'Stop',
  Skipped_Stopping_Point: 'Skip',
  Passing_Point: 'Pass',
};

/** A plain read-only list of the rows. Step 2 of #41 replaces it with the Journey view. */
@Component({
  imports: [SbbTableWrapper],
  selector: 'app-journey-view',
  styleUrl: './journey-view.scss',
  templateUrl: './journey-view.html',
})
export class JourneyView {
  private readonly store = inject(WorkspaceStore);

  protected readonly journeyLoaded = this.store.journeyLoaded;
  protected readonly rows = this.store.rows;

  protected stopSkipPassLabel(value: string | undefined): string {
    return value === undefined ? '' : (STOP_SKIP_PASS_LABELS[value] ?? value);
  }
}
