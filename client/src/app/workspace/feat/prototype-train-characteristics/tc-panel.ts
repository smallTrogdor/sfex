// PROTOTYPE (TC view): the sidebar of one Range line of the Train Characteristics view. Variant A
// has one tab per topic, variant B a Basic tab with what das_client uses and an Advanced tab with
// the rest under headings. Throwaway.
import { Component, computed, inject, input, output } from '@angular/core';
import { SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbTab, SbbTabContent, SbbTabGroup, SbbTabLabel } from '@sbb-esta/lyne-angular/tabs';
import { LanguageStore, prototypeVariant } from '../../../shared/util';
import type { TrainCharacteristicsRange, TrainCharacteristicsView } from '../../data-access';
import { injectMessages } from '../../util';
import {
  ADVANCED_SECTIONS,
  BASIC_FIELDS,
  fieldValue,
  GROUP_LABELS,
  TABS_BY_TOPIC,
  type TcEdit,
  type TcFieldSpec,
} from './fields';
import { PrototypeTcField } from './tc-field';

const UNCOVERED = {
  en: { title: 'No Train Characteristics', text: 'No TrainCharacteristics applies to these Rows. Upload one or create one. It applies from the first of these Rows on.', whole: 'The Journey has no TrainCharacteristics. Upload one or create one. It applies to the whole Journey.' },
  de: { title: 'Keine Zugeigenschaften', text: 'Für diese Zeilen gelten keine TrainCharacteristics. Lade welche hoch oder erstelle sie. Sie gelten ab der ersten dieser Zeilen.', whole: 'Die Fahrordnung hat keine TrainCharacteristics. Lade welche hoch oder erstelle sie. Sie gelten für die ganze Fahrordnung.' },
  fr: { title: 'Aucune caractéristique du train', text: 'Aucun TrainCharacteristics ne s’applique à ces lignes. Téléverses-en un ou crées-en un. Il s’applique dès la première de ces lignes.', whole: 'La marche n’a pas de TrainCharacteristics. Téléverses-en un ou crées-en un. Il s’applique à toute la marche.' },
  it: { title: 'Nessuna caratteristica del treno', text: 'Nessun TrainCharacteristics vale per queste righe. Caricane uno o creane uno. Vale dalla prima di queste righe.', whole: 'L’orario di marcia non ha TrainCharacteristics. Caricane uno o creane uno. Vale per tutto l’orario di marcia.' },
} as const;

@Component({
  imports: [PrototypeTcField, SbbSecondaryButton, SbbTab, SbbTabContent, SbbTabGroup, SbbTabLabel],
  selector: 'app-prototype-tc-panel',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .identity {
      padding: 0.75rem;
      border-left: 3px solid var(--tc-color);
      border-radius: var(--sbb-border-radius-2x, 0.5rem);
      background: color-mix(in srgb, var(--tc-color) 8%, var(--sbb-background-color-1));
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
      color: var(--tc-color);
    }
    .actions {
      display: flex;
      gap: 0.5rem;
    }
    .fields {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      padding-top: 1rem;
    }
    h4 {
      margin: 0.75rem 0 0;
      font-size: 0.8125rem;
      color: var(--sbb-color-4);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    h4:first-child {
      margin-top: 0;
    }
  `,
  template: `
    @let r = range();
    @if (r.uncovered) {
      <div class="identity">
        <span class="missing">{{ uncovered().title }}</span>
        <p class="small">{{ r.startSegment === 0 && r.endSegment >= segmentCount() ? uncovered().whole : uncovered().text }}</p>
      </div>
      <div class="actions">
        <sbb-secondary-button size="s" icon-name="upload-small" (click)="upload.emit(r)">
          {{ m().prototypeTc.upload }}
        </sbb-secondary-button>
        <sbb-secondary-button size="s" icon-name="plus-small" (click)="create.emit(r)">
          {{ m().prototypeTc.create }}
        </sbb-secondary-button>
      </div>
    } @else {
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
        @if (variant() === 'B') {
          <sbb-tab-group size="s">
            <sbb-tab-label>{{ GROUP_LABELS.basic[lang()] }}</sbb-tab-label>
            <sbb-tab>
              <ng-template sbbTabContent>
                <div class="fields">
                  @for (spec of basic; track spec.key) {
                    <app-prototype-tc-field [spec]="spec" [owner]="tc.fileName" [value]="value(tc, spec)" (valueChange)="emit(tc.fileName, spec, $event)" />
                  }
                </div>
              </ng-template>
            </sbb-tab>
            <sbb-tab-label>{{ GROUP_LABELS.advanced[lang()] }}</sbb-tab-label>
            <sbb-tab>
              <ng-template sbbTabContent>
                <div class="fields">
                  @for (section of advanced; track section.group) {
                    <h4>{{ GROUP_LABELS[section.group][lang()] }}</h4>
                    @for (spec of section.fields; track spec.key) {
                      <app-prototype-tc-field [spec]="spec" [owner]="tc.fileName" [value]="value(tc, spec)" (valueChange)="emit(tc.fileName, spec, $event)" />
                    }
                  }
                </div>
              </ng-template>
            </sbb-tab>
          </sbb-tab-group>
        } @else {
          <sbb-tab-group size="s">
            @for (tab of topics; track tab.group) {
              <sbb-tab-label>{{ GROUP_LABELS[tab.group][lang()] }}</sbb-tab-label>
              <sbb-tab>
                <ng-template sbbTabContent>
                  <div class="fields">
                    @for (spec of tab.fields; track spec.key) {
                      <app-prototype-tc-field [spec]="spec" [owner]="tc.fileName" [value]="value(tc, spec)" (valueChange)="emit(tc.fileName, spec, $event)" />
                    }
                  </div>
                </ng-template>
              </sbb-tab>
            }
          </sbb-tab-group>
        }
      } @else {
        <div class="actions">
          <sbb-secondary-button size="s" icon-name="upload-small" (click)="upload.emit(r)">
            {{ m().prototypeTc.upload }}
          </sbb-secondary-button>
          <sbb-secondary-button size="s" icon-name="plus-small" (click)="create.emit(r)">
            {{ m().prototypeTc.create }}
          </sbb-secondary-button>
        </div>
      }
    }
  `,
})
export class PrototypeTcPanel {
  readonly range = input.required<TrainCharacteristicsRange>();
  readonly tc = input<TrainCharacteristicsView>();
  /** How many other Range lines refer to the same TrainCharacteristics. */
  readonly otherLines = input(0);
  /** How many SegmentProfileReferences the JourneyProfile has. */
  readonly segmentCount = input(0);
  readonly edit = output<TcEdit>();
  readonly upload = output<TrainCharacteristicsRange>();
  readonly create = output<TrainCharacteristicsRange>();
  protected readonly m = injectMessages();
  protected readonly lang = inject(LanguageStore).language;
  protected readonly variant = prototypeVariant;
  protected readonly GROUP_LABELS = GROUP_LABELS;
  protected readonly topics = TABS_BY_TOPIC;
  protected readonly basic = BASIC_FIELDS;
  protected readonly advanced = ADVANCED_SECTIONS;
  protected readonly value = fieldValue;
  protected readonly uncovered = computed(() => UNCOVERED[this.lang()]);
  protected readonly version = computed(() => {
    const tc = this.tc();
    const r = this.range();
    const minor = tc ? tc.versionMinor : r.versionMinor;
    const major = tc ? tc.versionMajor : r.versionMajor;
    return minor === undefined ? major : `${major}.${minor}`;
  });
  protected readonly sharedNote = computed(() => {
    const n = this.otherLines();
    const text = n === 1 ? this.m().prototypeTc.sharedNote : this.m().prototypeTc.sharedNotePlural;
    return text.replace('{n}', String(n));
  });

  protected emit(fileName: string, spec: TcFieldSpec, value: string): void {
    this.edit.emit({ fileName, field: spec.key, value });
  }
}
