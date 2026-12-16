// PROTOTYPE (TC tab), variant B: a read-only sheet per TrainCharacteristics with its values as
// large figures, side by side for comparison. Edit opens the side panel, as in the Journey view.
// Throwaway.
import { Component, computed, input, output, signal } from '@angular/core';
import { SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbFormField, SbbHint } from '@sbb-esta/lyne-angular/form-field';
import {
  SbbSidebar,
  SbbSidebarCloseButton,
  SbbSidebarContainer,
  SbbSidebarContent,
  SbbSidebarTitle,
} from '@sbb-esta/lyne-angular/sidebar';
import type { TrainCharacteristicsView } from '../../data-access';
import { injectMessages } from '../../util';
import { fieldValue, TC_FIELDS, versionOf, type TcEdit } from './fields';

@Component({
  imports: [
    SbbFormField,
    SbbHint,
    SbbSecondaryButton,
    SbbSidebar,
    SbbSidebarCloseButton,
    SbbSidebarContainer,
    SbbSidebarContent,
    SbbSidebarTitle,
  ],
  selector: 'app-prototype-tc-variant-b',
  styles: `
    :host {
      display: block;
    }
    sbb-sidebar-container {
      position: relative;
      height: calc(100vh - 14rem);
      min-height: 28rem;
      margin-inline: calc(-1 * var(--page-gutter, 0px));
      overflow: hidden;
      background: var(--sbb-background-color-1);
    }
    sbb-sidebar-content {
      padding: 1.25rem var(--page-gutter, 1rem) 2rem;
    }
    sbb-sidebar {
      width: 26rem;
    }
    .sheets {
      display: flex;
      flex-wrap: wrap;
      gap: 1.25rem;
      padding: 0.25rem 1.25rem 1.25rem 0.25rem;
      align-items: flex-start;
    }
    .sheet {
      flex: 0 1 34rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
      padding: 1.25rem 1.5rem 1.5rem;
      border-radius: var(--sbb-border-radius-4x);
      background: var(--sbb-background-color-1);
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12);
      outline: 2px solid transparent;
    }
    .sheet.selected {
      outline-color: var(--sbb-color-red, #eb0000);
    }
    .sheet header {
      display: flex;
      align-items: baseline;
      gap: 0.75rem;
    }
    .sheet h3 {
      margin: 0;
      font: 600 1.25rem/1.2 ui-monospace, Menlo, monospace;
    }
    .muted {
      font-size: 0.8125rem;
      color: var(--sbb-color-4);
    }
    .sheet header sbb-secondary-button {
      margin-left: auto;
      align-self: center;
    }
    .figures {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 0.75rem;
    }
    .figure {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      padding: 0.75rem;
      border-radius: var(--sbb-border-radius-2x, 0.5rem);
      background: var(--sbb-background-color-2, #f6f6f6);
    }
    .figure .value {
      font-size: 1.75rem;
      font-weight: 600;
      line-height: 1.1;
    }
    .figure .value small {
      font-size: 0.875rem;
      font-weight: normal;
      margin-left: 0.125rem;
    }
    .figure .value.unset {
      font-size: 1rem;
      font-weight: normal;
      color: var(--sbb-color-4);
    }
    .figure .label {
      font-size: 0.75rem;
      color: var(--sbb-color-4);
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
    }
    .panel {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .identity {
      padding: 0.75rem;
      border-radius: var(--sbb-border-radius-2x, 0.5rem);
      background: var(--sbb-background-color-2, #f6f6f6);
    }
    .identity p {
      margin: 0.5rem 0 0;
      font-size: 0.75rem;
      color: var(--sbb-color-4);
    }
    sbb-form-field {
      width: 100%;
    }
  `,
  template: `
    <sbb-sidebar-container>
      <sbb-sidebar-content>
        <div class="sheets">
          @for (tc of trainCharacteristics(); track tc.fileName) {
            <section class="sheet" [class.selected]="selected() === tc.fileName">
              <header>
                <h3>{{ tc.id }}</h3>
                <span class="muted">{{ m().prototypeTc.version }} {{ version(tc) }}</span>
                <sbb-secondary-button size="s" icon-name="pen-small" (click)="selected.set(tc.fileName)">
                  {{ m().prototypeTc.edit }}
                </sbb-secondary-button>
              </header>
              <div class="figures">
                @for (field of figures; track field.key) {
                  @let v = value(tc, field.key);
                  <div class="figure">
                    <span class="value" [class.unset]="v === undefined">
                      @if (v === undefined) {
                        {{ m().prototypeTc.notSet }}
                      } @else {
                        {{ v }}<small>{{ field.unit }}</small>
                      }
                    </span>
                    <span class="label">{{ field.label(m()) }}</span>
                  </div>
                }
              </div>
              <dl>
                <dt>{{ m().prototypeTc.ruId }}</dt>
                <dd>{{ tc.ruId || m().prototypeTc.notSet }}</dd>
                <dt>{{ m().prototypeTc.file }}</dt>
                <dd>{{ tc.fileName }}</dd>
              </dl>
            </section>
          }
        </div>
      </sbb-sidebar-content>

      <sbb-sidebar
        position="end"
        mode="side"
        color="milk"
        [opened]="!!current()"
        (openedChange)="!$event && selected.set(undefined)"
      >
        <sbb-sidebar-title>{{ m().prototypeTc.tc }}</sbb-sidebar-title>
        <sbb-sidebar-close-button />
        @if (current(); as tc) {
          <div class="panel">
            <div class="identity">
              <dl>
                <dt>TC_ID</dt>
                <dd>{{ tc.id }}</dd>
                <dt>{{ m().prototypeTc.version }}</dt>
                <dd>{{ version(tc) }}</dd>
              </dl>
              <p>{{ m().prototypeTc.readOnly }}</p>
            </div>
            @for (field of fields; track field.key) {
              <sbb-form-field size="s">
                <label [for]="'b-' + field.key">{{ field.label(m()) }}</label>
                <input
                  [id]="'b-' + field.key"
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
          </div>
        }
      </sbb-sidebar>
    </sbb-sidebar-container>
  `,
})
export class PrototypeTcVariantB {
  readonly trainCharacteristics = input.required<readonly TrainCharacteristicsView[]>();
  readonly edit = output<TcEdit>();
  protected readonly m = injectMessages();
  protected readonly fields = TC_FIELDS;
  protected readonly figures = TC_FIELDS.filter((field) => field.key !== 'ruId');
  protected readonly value = fieldValue;
  protected readonly version = versionOf;
  protected readonly selected = signal<string | undefined>(undefined);
  protected readonly current = computed(() =>
    this.trainCharacteristics().find((tc) => tc.fileName === this.selected()),
  );

  protected emit(fileName: string, field: TcEdit['field'], event: Event): void {
    this.edit.emit({ fileName, field, value: (event.target as HTMLInputElement).value });
  }
}
