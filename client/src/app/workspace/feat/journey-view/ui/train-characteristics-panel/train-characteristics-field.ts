import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { SbbError, SbbFormField, SbbHint } from '@sbb-esta/lyne-angular/form-field';
import {
  parseTrainCharacteristicsValue,
  type TrainCharacteristicsFieldSpec,
  type TrainCharacteristicsValueRefusal,
} from '../../../../domain';
import { injectMessages } from '../../../../util';

/**
 * One value of a TrainCharacteristics. It stores every value its XSD type allows on each
 * keystroke. A value outside the type stays in the field with the reason under it, and is not
 * stored.
 */
@Component({
  imports: [SbbError, SbbFormField, SbbHint],
  selector: 'app-train-characteristics-field',
  styles: `
    sbb-form-field {
      width: 100%;
    }
  `,
  template: `
    @let s = spec();
    <sbb-form-field size="s">
      <label [for]="id()">{{ m().fields[s.field] }}</label>
      @if (s.type.kind === 'choice') {
        <select [id]="id()" (change)="take($event)">
          <option value="" [selected]="!text()">{{ m().notSet }}</option>
          @for (option of s.type.options; track option) {
            <option [value]="option" [selected]="option === text()">{{ option }}</option>
          }
        </select>
      } @else {
        <input
          [id]="id()"
          [attr.inputmode]="s.type.kind === 'text' || s.type.kind === 'duration' ? null : 'decimal'"
          [value]="text()"
          (input)="take($event)"
        />
      }
      @if (s.unit) {
        <span slot="suffix">{{ s.unit }}</span>
      }
      @if (error(); as error) {
        <sbb-error>{{ error }}</sbb-error>
      } @else if (s.type.kind === 'text' && s.type.maxLength !== undefined) {
        <sbb-hint>{{ m().refusals.length(s.type.maxLength) }}</sbb-hint>
      } @else if (s.type.kind === 'duration') {
        <sbb-hint>{{ m().durationHint }}</sbb-hint>
      }
    </sbb-form-field>
  `,
})
export class TrainCharacteristicsField {
  readonly spec = input.required<TrainCharacteristicsFieldSpec>();
  /** The text of the stored value. The field shows it again when another file is shown. */
  readonly value = input<string>();
  /** The file name of the TrainCharacteristics. The typed text starts over when it changes. */
  readonly owner = input.required<string>();
  readonly valueChange = output<string>();

  private readonly messages = injectMessages();
  protected readonly m = computed(() => this.messages().trainCharacteristics);
  protected readonly id = computed(() => `train-characteristics-${this.spec().field}`);
  /**
   * What the user typed. It differs from the stored value while it is refused, or while it is
   * another way to write the same value, such as `45` for `45 s`. A stored value that changes
   * from elsewhere replaces it.
   */
  protected readonly text = linkedSignal<
    {
      readonly owner: string;
      readonly spec: TrainCharacteristicsFieldSpec;
      readonly value: string;
    },
    string
  >({
    source: () => ({ owner: this.owner(), spec: this.spec(), value: this.value() ?? '' }),
    computation: (source, previous) =>
      previous &&
      previous.source.owner === source.owner &&
      previous.source.spec === source.spec &&
      this.stores(previous.value, source.value)
        ? previous.value
        : source.value,
  });
  private readonly refusal = linkedSignal<unknown, TrainCharacteristicsValueRefusal | undefined>({
    source: () => ({ owner: this.owner(), field: this.spec().field }),
    computation: () => undefined,
  });
  protected readonly error = computed(() => {
    const refusal = this.refusal();
    const refusals = this.m().refusals;
    switch (refusal?.reason) {
      case undefined:
        return undefined;
      case 'integer':
      case 'number':
      case 'duration':
      case 'choice':
        return refusals[refusal.reason];
      case 'length':
        return refusals.length(refusal.max);
      case 'range':
        return refusals.range(refusal.min, refusal.max);
    }
  });

  /** Whether the typed text stores the same value as the shown one. */
  private stores(typed: string, shown: string): boolean {
    const type = this.spec().type;
    const a = parseTrainCharacteristicsValue(type, typed);
    const b = parseTrainCharacteristicsValue(type, shown);
    return a.ok && b.ok ? a.value === b.value : typed === shown;
  }

  protected take(event: Event): void {
    const typed = (event.target as HTMLInputElement | HTMLSelectElement).value;
    this.text.set(typed);
    const result = parseTrainCharacteristicsValue(this.spec().type, typed);
    this.refusal.set(result.ok ? undefined : result.refusal);
    if (result.ok) {
      this.valueChange.emit(result.value);
    }
  }
}
