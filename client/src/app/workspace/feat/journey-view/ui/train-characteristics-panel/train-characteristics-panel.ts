import { Component, computed, input, output } from '@angular/core';
import { SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbTab, SbbTabContent, SbbTabGroup, SbbTabLabel } from '@sbb-esta/lyne-angular/tabs';
import {
  formatDuration,
  TRAIN_CHARACTERISTICS_TABS,
  type TrainCharacteristics,
  type TrainCharacteristicsField as Field,
  type TrainCharacteristicsFieldSpec,
  type TrainCharacteristicsRange,
  type TrainCharacteristicsTab,
} from '../../../../domain';
import { injectMessages } from '../../../../util';
import { TrainCharacteristicsField } from './train-characteristics-field';

/** A value the user set in the sidebar. An empty value removes the attribute. */
export interface TrainCharacteristicsEdit {
  readonly fileName: string;
  readonly field: Field;
  readonly value: string;
}

/**
 * The sidebar of a Range line of the Train Characteristics view. A filled line shows the identity
 * of its TrainCharacteristics, read-only, and its values in two tabs. A hollow or dashed line
 * offers to upload or create one.
 */
@Component({
  imports: [
    SbbSecondaryButton,
    SbbTab,
    SbbTabContent,
    SbbTabGroup,
    SbbTabLabel,
    TrainCharacteristicsField,
  ],
  selector: 'app-train-characteristics-panel',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .identity {
      padding: 0.75rem;
      border-left: 3px solid var(--sbb-color-autumn);
      border-radius: var(--sbb-border-radius-2x, 0.5rem);
      background: color-mix(in srgb, var(--sbb-color-autumn) 8%, var(--sbb-background-color-1));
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
      overflow-wrap: anywhere;
      font-family: ui-monospace, Menlo, monospace;
    }
    .uncovered-title {
      margin: 0;
      font-size: 0.875rem;
      color: var(--sbb-color-autumn);
    }
    .note {
      margin: 0.5rem 0 0;
      font-size: 0.75rem;
      color: var(--sbb-color-4);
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
    h3 {
      margin: 0.75rem 0 0;
      font-size: 0.8125rem;
      color: var(--sbb-color-4);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    h3:first-child {
      margin-top: 0;
    }
  `,
  template: `
    @let r = range();
    @let t = m();
    <div class="identity">
      @if (r.kind === 'uncovered') {
        <p class="uncovered-title">{{ t.uncoveredTitle }}</p>
        <p class="note">{{ wholeJourney() ? t.uncoveredJourney : t.uncoveredRows }}</p>
      } @else {
        <dl>
          <dt>TC_ID</dt>
          <dd>{{ r.ref.id }}</dd>
          <dt>{{ t.version }}</dt>
          <dd>{{ version() }}</dd>
        </dl>
        <p class="note">
          {{ trainCharacteristics() ? t.referencedIn(segmentsReferring()) : t.missingFile }}
        </p>
      }
    </div>
    @if (trainCharacteristics(); as tc) {
      <sbb-tab-group size="s" [initialSelectedIndex]="tabIndex()" (tabChange)="selectTab($event)">
        @for (tab of tabs; track tab.tab) {
          <sbb-tab-label>{{ t.tabs[tab.tab] }}</sbb-tab-label>
          <sbb-tab>
            <ng-template sbbTabContent>
              <div class="fields">
                @for (section of tab.sections; track $index) {
                  @if (section.section; as name) {
                    <h3>{{ t.sections[name] }}</h3>
                  }
                  @for (spec of section.fields; track spec.field) {
                    <app-train-characteristics-field
                      [spec]="spec"
                      [owner]="tc.fileName"
                      [value]="shownValue(tc, spec)"
                      (valueChange)="
                        edit.emit({ fileName: tc.fileName, field: spec.field, value: $event })
                      "
                    />
                  }
                }
              </div>
            </ng-template>
          </sbb-tab>
        }
      </sbb-tab-group>
    } @else {
      <div class="actions">
        <sbb-secondary-button size="s" icon-name="upload-small" (click)="upload.emit()">
          {{ t.upload }}
        </sbb-secondary-button>
        <sbb-secondary-button size="s" icon-name="plus-small" (click)="create.emit()">
          {{ t.create }}
        </sbb-secondary-button>
      </div>
    }
  `,
})
export class TrainCharacteristicsPanel {
  readonly range = input.required<TrainCharacteristicsRange>();
  /** The TrainCharacteristics the range resolves to. Undefined for a hollow or dashed line. */
  readonly trainCharacteristics = input<TrainCharacteristics>();
  /** How many SegmentProfileReferences the ranges of this TrainCharacteristics cover. */
  readonly segmentsReferring = input(0);
  /** How many SegmentProfileReferences the JourneyProfile has. */
  readonly segmentCount = input(0);
  /** The tab that shows. It stays when the user selects another Range line. */
  readonly tab = input<TrainCharacteristicsTab>('train');
  readonly tabChange = output<TrainCharacteristicsTab>();
  readonly edit = output<TrainCharacteristicsEdit>();
  readonly upload = output<void>();
  readonly create = output<void>();

  private readonly messages = injectMessages();
  protected readonly m = computed(() => this.messages().trainCharacteristics);
  protected readonly tabs = TRAIN_CHARACTERISTICS_TABS;
  protected readonly tabIndex = computed(() =>
    TRAIN_CHARACTERISTICS_TABS.findIndex(({ tab }) => tab === this.tab()),
  );
  protected readonly wholeJourney = computed(() => {
    const range = this.range();
    return range.start === 0 && range.end >= this.segmentCount();
  });
  /** The version of the file, or the one the ref asks for while the file is missing. */
  protected readonly version = computed(() => {
    const identity = this.trainCharacteristics() ?? this.referencedIdentity();
    return identity
      ? [identity.versionMajor, identity.versionMinor]
          .filter((part) => part !== undefined)
          .join('.')
      : '';
  });
  private readonly referencedIdentity = computed(() => {
    const range = this.range();
    return range.kind === 'referenced' ? range.ref : undefined;
  });

  /** The text a field starts with. A duration shows in hours, minutes and seconds. */
  protected shownValue(tc: TrainCharacteristics, spec: TrainCharacteristicsFieldSpec): string {
    const value = spec.field === 'ruId' ? tc.ruId : (tc.features[spec.field] ?? '');
    return value && spec.type.kind === 'duration' ? formatDuration(value) : value;
  }

  /** The tab change event of Lyne carries the index of the tab the user chose. */
  protected selectTab(event: Event): void {
    const tab = TRAIN_CHARACTERISTICS_TABS[(event as Event & { activeIndex: number }).activeIndex];
    if (tab) {
      this.tabChange.emit(tab.tab);
    }
  }
}
