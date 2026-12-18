import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbCheckbox } from '@sbb-esta/lyne-angular/checkbox';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import {
  generateJourneyProfileFileName,
  generateSegmentProfileId,
  generateTrainCharacteristicsId,
  isCompleteNewJourneyFiles,
  NEW_VERSION,
  newJourneyFileNames,
  type CreateRefusal,
  type JourneyFileSetInventory,
  type NewJourneyFiles,
  type NewSegmentProfile,
  type SegmentProfileIdentification,
} from '../../../../domain';
import { injectMessages } from '../../../../util';

/** What the Add JourneyFiles form starts with. */
export interface AddJourneyFilesPreset {
  readonly journeyProfile: boolean;
  readonly trainCharacteristics: boolean;
  /** One SegmentProfile each. A missing SegmentProfile gives the `SP_ID` and versions of its reference. */
  readonly segmentProfiles: readonly SegmentProfileIdentification[];
}

/**
 * The Add JourneyFiles form: a JourneyProfile and a TrainCharacteristics while the Journey file set
 * has none, and any number of SegmentProfiles. It lists the names of the files it will create.
 */
@Component({
  imports: [SbbButton, SbbCheckbox, SbbFormField, SbbSecondaryButton],
  selector: 'app-add-journey-files-form',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--sbb-spacing-fixed-5x);
      min-width: min(40rem, 80vw);
    }
    section {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: var(--sbb-spacing-fixed-2x);
    }
    h3 {
      margin: 0;
      font-size: 1rem;
    }
    .note {
      margin: 0;
      font-size: 0.875rem;
      color: var(--sbb-color-4);
    }
    .error {
      margin: 0;
      color: var(--sbb-color-error);
    }
    .segment {
      display: grid;
      grid-template-columns: 1fr 9rem 6rem auto;
      gap: var(--sbb-spacing-fixed-3x);
      align-items: center;
      width: 100%;
    }
    .ids {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: var(--sbb-spacing-fixed-3x);
      width: 100%;
    }
    sbb-form-field {
      width: 100%;
    }
    .names {
      margin: 0;
      padding-left: 1.25rem;
      font-family: var(--sbb-typo-font-family-monospace, monospace);
      font-size: 0.875rem;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: var(--sbb-spacing-fixed-3x);
    }
  `,
  template: `
    <section>
      <h3>{{ m().addJourneyFiles.journeyProfileAndTrainCharacteristics }}</h3>
      @if (inventory().hasJourneyProfile) {
        <p class="note">{{ m().addJourneyFiles.hasJourneyProfile }}</p>
      } @else {
        <sbb-checkbox
          [checked]="wantJourneyProfile()"
          (change)="wantJourneyProfile.set(checked($event))"
        >
          JourneyProfile
        </sbb-checkbox>
        @if (inventory().segmentProfiles.length > 0) {
          <p class="note">
            {{ m().addJourneyFiles.referencesExisting(inventory().segmentProfiles.length) }}
          </p>
        }
      }
      @if (inventory().hasTrainCharacteristics) {
        <p class="note">{{ m().addJourneyFiles.hasTrainCharacteristics }}</p>
      } @else {
        <sbb-checkbox
          [checked]="wantTrainCharacteristics()"
          (change)="wantTrainCharacteristics.set(checked($event))"
        >
          TrainCharacteristics
        </sbb-checkbox>
      }
    </section>

    <section>
      <h3>SegmentProfiles</h3>
      @for (segment of segments(); track $index; let index = $index) {
        <div class="segment">
          <sbb-form-field size="s">
            <label [for]="'new-sp-id-' + index">SP_ID</label>
            <input
              #spId
              [id]="'new-sp-id-' + index"
              [value]="segment.spId"
              (input)="editSegment(index, { spId: spId.value })"
            />
          </sbb-form-field>
          <sbb-form-field size="s">
            <label [for]="'new-sp-length-' + index">{{ m().addJourneyFiles.length }}</label>
            <input
              #length
              [id]="'new-sp-length-' + index"
              inputmode="decimal"
              required
              [value]="segment.length"
              (input)="editSegment(index, { length: length.value })"
            />
          </sbb-form-field>
          <span class="note">{{ m().common.version(version(segment)) }}</span>
          <sbb-secondary-button
            size="s"
            icon-name="trash-small"
            [attr.aria-label]="m().addJourneyFiles.removeSegmentProfile(segment.spId)"
            (click)="removeSegment(index)"
          />
        </div>
      }
      @if (inventory().hasJourneyProfile && segments().length > 0) {
        <p class="note">{{ m().addJourneyFiles.referenceAtEnd }}</p>
      }
      <sbb-secondary-button size="s" icon-name="plus-small" (click)="addSegment()">
        {{ m().addJourneyFiles.addSegmentProfile }}
      </sbb-secondary-button>
    </section>

    @if (segments().length > 0 || wantTrainCharacteristics()) {
      <section>
        <h3>{{ m().addJourneyFiles.companies }}</h3>
        <div class="ids">
          @if (segments().length > 0) {
            <sbb-form-field size="s">
              <label for="new-im-id">{{ m().addJourneyFiles.imId }}</label>
              <input #im id="new-im-id" required [value]="imId()" (input)="imId.set(im.value)" />
            </sbb-form-field>
          }
          @if (wantTrainCharacteristics()) {
            <sbb-form-field size="s">
              <label for="new-ru-id">TC_RU_ID</label>
              <input #ru id="new-ru-id" required [value]="ruId()" (input)="ruId.set(ru.value)" />
            </sbb-form-field>
          }
        </div>
      </section>
    }

    <section>
      <h3>{{ m().addJourneyFiles.filesCreated }}</h3>
      @if (names().length === 0) {
        <p class="note">{{ m().addJourneyFiles.nothingYet }}</p>
      } @else {
        <ul class="names" [attr.aria-label]="m().addJourneyFiles.filesCreated">
          @for (name of names(); track $index) {
            <li>{{ name }}</li>
          }
        </ul>
      }
    </section>

    @if (refusalText(); as text) {
      <p class="error" role="alert">{{ text }}</p>
    }

    <div class="actions">
      <sbb-secondary-button size="m" (click)="cancelled.emit()">
        {{ m().common.cancel }}
      </sbb-secondary-button>
      <sbb-button size="m" [disabled]="!complete()" (click)="submit()">
        {{ m().addJourneyFiles.create(names().length) }}
      </sbb-button>
    </div>
  `,
})
export class AddJourneyFilesForm {
  readonly preset = input.required<AddJourneyFilesPreset>();
  /**
   * What the Journey file set has. The form offers no second JourneyProfile or
   * TrainCharacteristics.
   */
  readonly inventory = input.required<JourneyFileSetInventory>();
  /** The `IM_ID` the form starts with. Empty when no JourneyFile has one. */
  readonly suggestedImId = input('');
  /** The `TC_RU_ID` the form starts with. Empty when no JourneyFile has one. */
  readonly suggestedRuId = input('');
  /** Gives a number from 0 up to 1. The suggested IDs come from it. */
  readonly random = input.required<() => number>();
  /** Why the last create was refused. */
  readonly refusal = input<CreateRefusal>();

  readonly create = output<NewJourneyFiles>();

  protected readonly m = injectMessages();
  readonly cancelled = output<void>();

  protected readonly wantJourneyProfile = linkedSignal(
    () => this.preset().journeyProfile && !this.inventory().hasJourneyProfile,
  );
  protected readonly wantTrainCharacteristics = linkedSignal(
    () => this.preset().trainCharacteristics && !this.inventory().hasTrainCharacteristics,
  );
  protected readonly segments = linkedSignal<readonly NewSegmentProfile[]>(() =>
    this.preset().segmentProfiles.map((segmentProfile) => ({ ...segmentProfile, length: '' })),
  );
  protected readonly imId = linkedSignal(() => this.suggestedImId());
  protected readonly ruId = linkedSignal(() => this.suggestedRuId());
  private readonly journeyProfileFileName = computed(() =>
    generateJourneyProfileFileName(this.random()),
  );
  private readonly trainCharacteristicsId = computed(() =>
    generateTrainCharacteristicsId(this.random()),
  );

  protected readonly request = computed<NewJourneyFiles>(() => ({
    ...(this.wantJourneyProfile() && { journeyProfileFileName: this.journeyProfileFileName() }),
    ...(this.wantTrainCharacteristics() && {
      trainCharacteristicsId: this.trainCharacteristicsId(),
    }),
    segmentProfiles: this.segments(),
    imId: this.imId(),
    ruId: this.ruId(),
  }));
  protected readonly complete = computed(() => isCompleteNewJourneyFiles(this.request()));
  protected readonly names = computed(() => newJourneyFileNames(this.request()));

  /** The request of the last create. A refusal is about this request only. */
  private readonly submitted = signal<NewJourneyFiles | undefined>(undefined);

  /** Why the last create was refused. Nothing once the user changed the form after it. */
  protected readonly refusalText = computed(() => {
    const refusal = this.submitted() === this.request() ? this.refusal() : undefined;
    const m = this.m().addJourneyFiles;
    switch (refusal?.reason) {
      case undefined:
        return undefined;
      case 'incomplete':
        return m.refusedIncomplete;
      case 'journeyProfileExists':
        return m.refusedJourneyProfileExists;
      case 'trainCharacteristicsExists':
        return m.refusedTrainCharacteristicsExists;
      case 'segmentProfileExists':
        return m.refusedSegmentProfileExists(refusal.spIds.join(', '));
    }
  });

  protected submit(): void {
    this.submitted.set(this.request());
    this.create.emit(this.request());
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected version({ versionMajor, versionMinor }: SegmentProfileIdentification): string {
    return versionMinor === undefined ? versionMajor : `${versionMajor}.${versionMinor}`;
  }

  protected addSegment(): void {
    this.segments.update((segments) => [
      ...segments,
      {
        spId: generateSegmentProfileId(this.random()),
        versionMajor: NEW_VERSION,
        versionMinor: NEW_VERSION,
        length: '',
      },
    ]);
  }

  protected editSegment(index: number, change: Partial<NewSegmentProfile>): void {
    this.segments.update((segments) =>
      segments.map((segment, other) => (other === index ? { ...segment, ...change } : segment)),
    );
  }

  protected removeSegment(index: number): void {
    this.segments.update((segments) => segments.filter((_, other) => other !== index));
  }
}
