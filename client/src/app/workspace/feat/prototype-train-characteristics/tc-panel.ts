// PROTOTYPE (TC view): the sidebar content of one Range line of the Train Characteristics view.
// Throwaway.
import { Component, computed, input, output } from '@angular/core';
import { SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbFormField, SbbHint } from '@sbb-esta/lyne-angular/form-field';
import type { TrainCharacteristicsRange, TrainCharacteristicsView } from '../../data-access';
import { injectMessages } from '../../util';
import { fieldValue, TC_FIELDS, versionOf, type TcEdit } from './fields';

@Component({
  imports: [SbbFormField, SbbHint, SbbSecondaryButton],
  selector: 'app-prototype-tc-panel',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .identity {
      padding: 0.75rem;
      border-left: 3px solid var(--sbb-color-violet);
      border-radius: var(--sbb-border-radius-2x, 0.5rem);
      background: color-mix(in srgb, var(--sbb-color-violet) 8%, var(--sbb-background-color-1));
    }
    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 0.25rem 1rem;
      margin: 0;
      font-size: 0.875rem;
    }
    dt {
      color: var(--sbb-color-4);
    }
    dd {
      margin: 0;
      font-family: ui-monospace, Menlo, monospace;
    }
    .small {
      margin: 0.5rem 0 0;
      font-size: 0.75rem;
      color: var(--sbb-color-4);
    }
    .shared {
      margin: 0;
      padding: 0.5rem 0.75rem;
      font-size: 0.8125rem;
      border-radius: var(--sbb-border-radius-2x, 0.5rem);
      background: var(--sbb-background-color-2, #f6f6f6);
    }
    .missing {
      display: inline-block;
      margin-top: 0.5rem;
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--sbb-color-violet);
    }
    .actions {
      display: flex;
      gap: 0.5rem;
    }
    sbb-form-field {
      width: 100%;
    }
  `,
  template: `
    @let r = range();
    <div class="identity">
      <dl>
        <dt>TC_ID</dt>
        <dd>{{ r.id }}</dd>
        <dt>{{ m().prototypeTc.version }}</dt>
        <dd>{{ version() }}</dd>
      </dl>
      @if (tc()) {
        <p class="small">{{ m().prototypeTc.readOnly }}</p>
      } @else {
        <span class="missing">{{ m().prototypeTc.notInJourney }}</span>
        <p class="small">{{ m().prototypeTc.notInJourneyText }}</p>
      }
    </div>
    @if (tc(); as tc) {
      @if (otherLines() > 0) {
        <p class="shared">{{ sharedNote() }}</p>
      }
      @for (field of fields; track field.key) {
        <sbb-form-field size="s">
          <label [for]="'tc-' + field.key">{{ field.label(m()) }}</label>
          <input
            [id]="'tc-' + field.key"
            [type]="field.number ? 'number' : 'text'"
            [attr.min]="field.number ? 0 : null"
            [attr.max]="field.max ?? null"
            [attr.maxlength]="field.key === 'trainCategoryCode' ? 10 : null"
            [value]="value(tc, field.key) ?? ''"
            (input)="emit(tc.fileName, field.key, $event)"
          />
          @if (field.unit) {
            <span slot="suffix">{{ field.unit }}</span>
          }
          @if (field.hint) {
            <sbb-hint>{{ field.hint(m()) }}</sbb-hint>
          }
        </sbb-form-field>
      }
    } @else {
      <div class="actions">
        <sbb-secondary-button size="s" icon-name="upload-small" (click)="upload.emit()">
          {{ m().prototypeTc.upload }}
        </sbb-secondary-button>
        <sbb-secondary-button size="s" icon-name="plus-small" (click)="create.emit(r)">
          {{ m().prototypeTc.create }}
        </sbb-secondary-button>
      </div>
    }
  `,
})
export class PrototypeTcPanel {
  readonly range = input.required<TrainCharacteristicsRange>();
  readonly tc = input<TrainCharacteristicsView>();
  /** How many other Range lines refer to the same TrainCharacteristics. */
  readonly otherLines = input(0);
  readonly edit = output<TcEdit>();
  readonly upload = output<void>();
  readonly create = output<TrainCharacteristicsRange>();
  protected readonly m = injectMessages();
  protected readonly fields = TC_FIELDS;
  protected readonly value = fieldValue;
  protected readonly version = computed(() => {
    const tc = this.tc();
    const r = this.range();
    return tc ? versionOf(tc) : r.versionMinor === undefined ? r.versionMajor : `${r.versionMajor}.${r.versionMinor}`;
  });
  protected readonly sharedNote = computed(() => {
    const n = this.otherLines();
    const text = n === 1 ? this.m().prototypeTc.sharedNote : this.m().prototypeTc.sharedNotePlural;
    return text.replace('{n}', String(n));
  });

  protected emit(fileName: string, field: TcEdit['field'], event: Event): void {
    this.edit.emit({ fileName, field, value: (event.target as HTMLInputElement).value });
  }
}
