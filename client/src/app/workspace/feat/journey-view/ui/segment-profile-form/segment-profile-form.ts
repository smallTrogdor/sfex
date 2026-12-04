import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbError, SbbFormField, SbbHint } from '@sbb-esta/lyne-angular/form-field';
import { isSegmentProfileLength } from '../../../../domain';

/** The fields of a new SegmentProfile. Insert emits them once `SP_Length` is valid. */
@Component({
  imports: [SbbButton, SbbError, SbbFormField, SbbHint, SbbSecondaryButton],
  selector: 'app-segment-profile-form',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    sbb-form-field {
      width: 100%;
    }
    .note {
      margin: 0;
      font-size: 0.875rem;
      color: var(--sbb-color-4);
    }
    .actions {
      display: flex;
      gap: 0.75rem;

      sbb-button {
        flex: 1 1 auto;
      }
    }
  `,
  template: `
    <p class="note">The SP_ID is generated when you insert the SegmentProfile.</p>
    <sbb-form-field size="s">
      <label for="new-segment-profile-length">SP_Length (m)</label>
      <input
        #length
        id="new-segment-profile-length"
        type="number"
        min="1"
        step="1"
        required
        (input)="lengthText.set(length.value)"
        (keydown.enter)="insert()"
      />
      <sbb-hint>Whole metres, greater than 0.</sbb-hint>
      @if (lengthInvalid()) {
        <sbb-error>SP_Length must be a whole number of metres greater than 0.</sbb-error>
      }
    </sbb-form-field>
    <sbb-form-field size="s">
      <label for="new-segment-profile-name">SP_Name</label>
      <input
        #name
        id="new-segment-profile-name"
        (input)="nameText.set(name.value)"
        (keydown.enter)="insert()"
      />
    </sbb-form-field>
    <div class="actions">
      <sbb-secondary-button size="m" (click)="insertAborted.emit()">Abort</sbb-secondary-button>
      <sbb-button size="m" [disabled]="!valid()" (click)="insert()">Insert</sbb-button>
    </div>
  `,
})
export class SegmentProfileForm {
  readonly insertSegmentProfile = output<{ readonly length: number; readonly name: string }>();
  readonly insertAborted = output<void>();

  private readonly lengthInput = viewChild.required<ElementRef<HTMLInputElement>>('length');
  protected readonly lengthText = signal('');
  protected readonly nameText = signal('');

  private readonly length = computed(() =>
    this.lengthText().trim() === '' ? NaN : Number(this.lengthText()),
  );
  protected readonly valid = computed(() => isSegmentProfileLength(this.length()));
  protected readonly lengthInvalid = computed(
    () => this.lengthText().trim() !== '' && !this.valid(),
  );

  constructor() {
    afterNextRender(() => this.lengthInput().nativeElement.focus());
  }

  protected insert(): void {
    if (this.valid()) {
      this.insertSegmentProfile.emit({ length: this.length(), name: this.nameText() });
    }
  }
}
