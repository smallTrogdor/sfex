import { Component, inject } from '@angular/core';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import {
  SbbStep,
  SbbStepLabel,
  SbbStepper,
  SbbStepperNext,
  SbbStepperPrevious,
} from '@sbb-esta/lyne-angular/stepper';
import { WorkspaceStore } from '../../data-access';
import { JourneyExport } from '../../feat/journey-export';
import { JourneyUpload } from '../../feat/journey-upload';
import { JourneyView } from '../../feat/journey-view';

/** The editor flow: import the files, edit the Journey, export the files. */
@Component({
  imports: [
    JourneyExport,
    JourneyUpload,
    JourneyView,
    SbbButton,
    SbbSecondaryButton,
    SbbStep,
    SbbStepLabel,
    SbbStepper,
    SbbStepperNext,
    SbbStepperPrevious,
  ],
  providers: [WorkspaceStore],
  selector: 'app-workspace-page',
  styleUrl: './workspace-page.scss',
  templateUrl: './workspace-page.html',
})
export class WorkspacePage {
  protected readonly store = inject(WorkspaceStore);
  protected readonly journeyLoaded = this.store.journeyLoaded;
}
