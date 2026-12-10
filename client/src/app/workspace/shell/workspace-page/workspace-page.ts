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
import { LINT_DEBOUNCE_CHOICES, WorkspaceStore } from '../../data-access';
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
  private readonly store = inject(WorkspaceStore);
  protected readonly journeyLoaded = this.store.journeyLoaded;
  /** SPIKE #118: lint state while editing, to feel the 150 ms debounce on the main thread. */
  protected readonly linting = this.store.linting;
  protected readonly latestLint = this.store.latestLint;
  protected readonly lintDebounceMs = this.store.lintDebounceMs;
  protected readonly debounceChoices = LINT_DEBOUNCE_CHOICES;
  /** Whether the user is on the Review step. Review lints the files only then. */
  protected readonly reviewing = signal(false);
  protected readonly REVIEW_STEP = REVIEW_STEP;
}
