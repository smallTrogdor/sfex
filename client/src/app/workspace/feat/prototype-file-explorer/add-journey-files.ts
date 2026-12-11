// PROTOTYPE, throwaway. The Add Journey files flow, as one form or as a wizard of three steps.
import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbCheckbox } from '@sbb-esta/lyne-angular/checkbox';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { createdFileName } from './create-files';
import { randomId, type AddPreset, type AddRequest } from './explorer-model';

interface SegmentDraft {
  readonly id: string;
  readonly length: string;
}

const STEPS = ['Choose the files', 'Fill in the values', 'Check and create'];

@Component({
  imports: [SbbButton, SbbCheckbox, SbbFormField, SbbSecondaryButton],
  selector: 'app-add-journey-files',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      min-width: min(36rem, 80vw);
    }
    h3 {
      margin: 0 0 0.5rem;
      font-size: 1rem;
    }
    section {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .note {
      margin: 0;
      font-size: 0.875rem;
      color: var(--sbb-color-4);
    }
    .steps {
      display: flex;
      gap: 0.5rem;
      margin: 0;
      padding: 0;
      list-style: none;
      font-size: 0.875rem;
    }
    .steps li {
      flex: 1;
      padding-top: 0.5rem;
      border-top: 3px solid var(--sbb-color-cloud);
      color: var(--sbb-color-4);
    }
    .steps li.current {
      border-color: var(--sbb-color-primary);
      color: inherit;
      font-weight: bold;
    }
    .segment {
      display: grid;
      grid-template-columns: 1fr 9rem auto;
      gap: 0.75rem;
      align-items: center;
    }
    .pair {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.75rem;
    }
    sbb-form-field {
      width: 100%;
    }
    ul.result {
      margin: 0;
      padding-left: 1.25rem;
      font-family: monospace;
      font-size: 0.875rem;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
    }
  `,
  template: `
    @if (wizard()) {
      <ol class="steps">
        @for (title of steps; track title; let index = $index) {
          <li [class.current]="index === step()">{{ index + 1 }}. {{ title }}</li>
        }
      </ol>
    }

    @if (!wizard() || step() === 0) {
      <section>
        <h3>Files</h3>
        <sbb-checkbox
          [checked]="wantJourneyProfile()"
          [disabled]="hasJourneyProfile()"
          (change)="wantJourneyProfile.set(checked($event))"
        >
          JourneyProfile
        </sbb-checkbox>
        @if (hasJourneyProfile()) {
          <p class="note">The Journey has a JourneyProfile, and it holds one.</p>
        } @else if (existingSegments() > 0) {
          <p class="note">
            It will reference the {{ existingSegments() }} SegmentProfiles of the Journey in upload
            order, then the new ones.
          </p>
        }
        <sbb-checkbox
          [checked]="wantTrainCharacteristics()"
          [disabled]="hasTrainCharacteristics()"
          (change)="wantTrainCharacteristics.set(checked($event))"
        >
          TrainCharacteristics, from a template
        </sbb-checkbox>
        @if (hasTrainCharacteristics()) {
          <p class="note">The Journey has a TrainCharacteristics.</p>
        }
        <p class="note">
          SegmentProfiles: {{ segments().length }}
          @if (hasJourneyProfile() && segments().length > 0) {
            . The JourneyProfile gets a reference to each at its end.
          }
        </p>
        <div>
          <sbb-secondary-button size="s" icon-name="plus-small" (click)="addSegment()">
            Add a SegmentProfile
          </sbb-secondary-button>
        </div>
      </section>
    }

    @if (!wizard() || step() === 1) {
      <section>
        <h3>Values</h3>
        @for (segment of segments(); track $index; let index = $index) {
          <div class="segment">
            <sbb-form-field size="s">
              <label [for]="'segment-id-' + index">SP_ID</label>
              <input
                [id]="'segment-id-' + index"
                [value]="segment.id"
                (input)="editSegment(index, { id: value($event) })"
              />
            </sbb-form-field>
            <sbb-form-field size="s">
              <label [for]="'segment-length-' + index">SP_Length in m</label>
              <input
                [id]="'segment-length-' + index"
                inputmode="decimal"
                [value]="segment.length"
                (input)="editSegment(index, { length: value($event) })"
              />
            </sbb-form-field>
            <sbb-secondary-button
              size="s"
              icon-name="trash-small"
              [attr.aria-label]="'Remove SegmentProfile ' + segment.id"
              (click)="removeSegment(index)"
            />
          </div>
        }
        <div class="pair">
          @if (segments().length > 0) {
            <sbb-form-field size="s">
              <label for="add-im-id">IM_ID of the SP_Zone</label>
              <input id="add-im-id" [value]="imId()" (input)="imId.set(value($event))" />
            </sbb-form-field>
          }
          @if (wantTrainCharacteristics()) {
            <sbb-form-field size="s">
              <label for="add-ru-id">TC_RU_ID</label>
              <input id="add-ru-id" [value]="ruId()" (input)="ruId.set(value($event))" />
            </sbb-form-field>
          }
        </div>
        @if (nothingToFill()) {
          <p class="note">These files need no values.</p>
        } @else {
          <p class="note">
            The IDs are suggested from the Journey's files where it has some. Versions start at 0.0.
          </p>
        }
      </section>
    }

    @if (!wizard() || step() === 2) {
      <section>
        <h3>Files this creates</h3>
        @if (resultNames().length === 0) {
          <p class="note">Nothing yet. Choose at least one file.</p>
        } @else {
          <ul class="result">
            @for (name of resultNames(); track $index) {
              <li>{{ name }}</li>
            }
          </ul>
        }
      </section>
    }

    <div class="actions">
      <sbb-secondary-button size="m" (click)="cancelled.emit()">Cancel</sbb-secondary-button>
      @if (wizard() && step() > 0) {
        <sbb-secondary-button size="m" (click)="step.set(step() - 1)">Back</sbb-secondary-button>
      }
      @if (wizard() && step() < 2) {
        <sbb-button size="m" [disabled]="!stepValid()" (click)="step.set(step() + 1)">
          Next
        </sbb-button>
      } @else {
        <sbb-button size="m" [disabled]="!valid()" (click)="submit()">
          Create {{ resultNames().length }} {{ resultNames().length === 1 ? 'file' : 'files' }}
        </sbb-button>
      }
    </div>
  `,
})
export class AddJourneyFiles {
  readonly preset = input.required<AddPreset>();
  readonly hasJourneyProfile = input(false);
  readonly hasTrainCharacteristics = input(false);
  readonly suggested = input<{ readonly imId: string; readonly ruId: string }>({
    imId: '',
    ruId: '',
  });
  /** How many SegmentProfiles the Journey already has. */
  readonly existingSegments = input(0);
  readonly wizard = input(false);

  readonly create = output<AddRequest>();
  readonly cancelled = output<void>();

  protected readonly steps = STEPS;
  protected readonly step = signal(0);
  protected readonly wantJourneyProfile = linkedSignal(
    () => this.preset().journeyProfile && !this.hasJourneyProfile(),
  );
  protected readonly wantTrainCharacteristics = linkedSignal(
    () => this.preset().trainCharacteristics && !this.hasTrainCharacteristics(),
  );
  protected readonly segments = linkedSignal<readonly SegmentDraft[]>(() =>
    this.preset().segmentIds.map((id) => ({ id: id || randomId('SP_'), length: '' })),
  );
  protected readonly imId = linkedSignal(() => this.suggested().imId);
  protected readonly ruId = linkedSignal(() => this.suggested().ruId);

  protected readonly nothingToFill = computed(
    () => this.segments().length === 0 && !this.wantTrainCharacteristics(),
  );
  private readonly anyFile = computed(
    () =>
      this.wantJourneyProfile() || this.wantTrainCharacteristics() || this.segments().length > 0,
  );
  private readonly valuesValid = computed(
    () =>
      this.segments().every((segment) => segment.id.trim() !== '' && Number(segment.length) > 0) &&
      (this.segments().length === 0 || this.imId().trim() !== '') &&
      (!this.wantTrainCharacteristics() || this.ruId().trim() !== ''),
  );
  protected readonly valid = computed(() => this.anyFile() && this.valuesValid());
  protected readonly stepValid = computed(() =>
    this.step() === 0 ? this.anyFile() : this.valuesValid(),
  );

  protected readonly resultNames = computed(() => [
    ...(this.wantJourneyProfile() ? ['JP_<new id>_v0.0.xml'] : []),
    ...(this.wantTrainCharacteristics() ? ['TC_<new id>_v0.0.xml'] : []),
    ...this.segments().map((segment) => createdFileName('SP', segment.id)),
  ]);

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected addSegment(): void {
    this.segments.update((segments) => [...segments, { id: randomId('SP_'), length: '' }]);
  }

  protected editSegment(index: number, change: Partial<SegmentDraft>): void {
    this.segments.update((segments) =>
      segments.map((segment, other) => (other === index ? { ...segment, ...change } : segment)),
    );
  }

  protected removeSegment(index: number): void {
    this.segments.update((segments) => segments.filter((_, other) => other !== index));
  }

  protected submit(): void {
    this.create.emit({
      journeyProfile: this.wantJourneyProfile(),
      trainCharacteristics: this.wantTrainCharacteristics(),
      segments: this.segments().map(({ id, length }) => ({ id: id.trim(), length: length.trim() })),
      imId: this.imId().trim(),
      ruId: this.ruId().trim(),
    });
  }
}
