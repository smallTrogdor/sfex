// PROTOTYPE (TC tab), variant A: one always-editable form card per TrainCharacteristics. The
// identity sits read-only in the card header. Throwaway.
import { Component, input, output } from '@angular/core';
import { SbbFormField, SbbHint } from '@sbb-esta/lyne-angular/form-field';
import { SbbMiniButton } from '@sbb-esta/lyne-angular/button';
import { SbbTooltipTrigger } from '@sbb-esta/lyne-angular/tooltip';
import type { TrainCharacteristicsView } from '../../data-access';
import { injectMessages } from '../../util';
import { fieldValue, TC_FIELDS, versionOf, type TcEdit } from './fields';

@Component({
  imports: [SbbFormField, SbbHint, SbbMiniButton, SbbTooltipTrigger],
  selector: 'app-prototype-tc-variant-a',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      max-width: 72rem;
    }
    .card {
      border: 1px solid var(--sbb-color-6, #dcdcdc);
      border-radius: var(--sbb-border-radius-4x);
      background: var(--sbb-background-color-1);
      overflow: hidden;
    }
    .card > header {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 0.875rem 1.25rem;
      background: var(--sbb-background-color-2, #f6f6f6);
      border-bottom: 1px solid var(--sbb-color-6, #dcdcdc);
    }
    .id {
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
    }
    .id small {
      font-size: 0.75rem;
      color: var(--sbb-color-4);
    }
    .id strong {
      font: 600 1.125rem/1.2 ui-monospace, Menlo, monospace;
    }
    .version {
      padding: 0.125rem 0.5rem;
      border-radius: 999px;
      border: 1px solid var(--sbb-color-4);
      font-size: 0.8125rem;
      white-space: nowrap;
    }
    .file {
      margin-left: auto;
      font-size: 0.8125rem;
      color: var(--sbb-color-4);
    }
    .fields {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 1rem;
      padding: 1.25rem;
    }
    sbb-form-field {
      width: 100%;
    }
    .unit {
      color: var(--sbb-color-4);
      padding-inline-end: 0.25rem;
    }
  `,
  template: `
    @for (tc of trainCharacteristics(); track tc.fileName) {
      <section class="card" [attr.aria-label]="tc.id">
        <header>
          <div class="id">
            <small>TC_ID</small>
            <strong>{{ tc.id }}</strong>
          </div>
          <span class="version">{{ m().prototypeTc.version }} {{ version(tc) }}</span>
          <sbb-mini-button
            icon-name="lock-closed-small"
            [attr.aria-label]="m().prototypeTc.readOnly"
            [sbbTooltip]="m().prototypeTc.readOnly"
          />
          <span class="file">{{ tc.fileName }}</span>
        </header>
        <div class="fields">
          @for (field of fields; track field.key) {
            <sbb-form-field size="m" floating-label>
              <label [for]="tc.fileName + field.key">{{ field.label(m()) }}</label>
              <input
                [id]="tc.fileName + field.key"
                [type]="field.number ? 'number' : 'text'"
                [attr.min]="field.number ? 0 : null"
                [attr.max]="field.max ?? null"
                [attr.maxlength]="field.key === 'trainCategoryCode' ? 10 : null"
                [value]="value(tc, field.key) ?? ''"
                (change)="emit(tc.fileName, field.key, $event)"
              />
              @if (field.unit) {
                <span slot="suffix" class="unit">{{ field.unit }}</span>
              }
              @if (field.hint) {
                <sbb-hint>{{ field.hint(m()) }}</sbb-hint>
              }
            </sbb-form-field>
          }
        </div>
      </section>
    }
  `,
})
export class PrototypeTcVariantA {
  readonly trainCharacteristics = input.required<readonly TrainCharacteristicsView[]>();
  readonly edit = output<TcEdit>();
  protected readonly m = injectMessages();
  protected readonly fields = TC_FIELDS;
  protected readonly value = fieldValue;
  protected readonly version = versionOf;

  protected emit(fileName: string, field: TcEdit['field'], event: Event): void {
    this.edit.emit({ fileName, field, value: (event.target as HTMLInputElement).value });
  }
}
