import { Component, inject, signal } from '@angular/core';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbHeader } from '@sbb-esta/lyne-angular/header';
import {
  SbbStep,
  SbbStepLabel,
  SbbStepper,
  SbbStepperNext,
  SbbStepperPrevious,
} from '@sbb-esta/lyne-angular/stepper';
import { WorkspaceStore } from '../../data-access';
import { JourneyReview } from '../../feat/journey-review';
import { JourneyUpload } from '../../feat/journey-upload';
import { JourneyView } from '../../feat/journey-view';

/** The position of the Review step in the stepper. */
const REVIEW_STEP = 2;

/** The editor flow: import the files, edit the Journey, review and export the files. */
@Component({
  imports: [
    JourneyReview,
    JourneyUpload,
    JourneyView,
    SbbButton,
    SbbHeader,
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
  protected readonly journeyLoaded = inject(WorkspaceStore).journeyLoaded;
  /** Whether the user is on the Review step. Review compares the files only then. */
  protected readonly reviewing = signal(false);
  protected readonly REVIEW_STEP = REVIEW_STEP;
}
