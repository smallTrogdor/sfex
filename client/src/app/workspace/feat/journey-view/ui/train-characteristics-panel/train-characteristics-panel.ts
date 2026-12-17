import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbMenu, SbbMenuButton, SbbMenuTrigger } from '@sbb-esta/lyne-angular/menu';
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
 * of its TrainCharacteristics, read-only, and its values in two tabs. A field shows when it has
 * a value, and the `TC_RU_ID` always. The plus of a section adds one of its other fields. A hollow
 * or dashed line offers to upload or create one.
 */
@Component({
  imports: [
    SbbMenu,
    SbbMenuButton,
    SbbMenuTrigger,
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
      border: 1px solid var(--sbb-color-cloud);
      border-radius: var(--sbb-border-radius-4x, 0.5rem);
    }
    .facts {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem 2rem;
    }
    .fact {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .value {
      font-size: 1rem;
      overflow-wrap: anywhere;
    }
    .label,
    .note {
      font-size: 0.75rem;
      color: var(--sbb-color-4);
    }
    .uncovered-title {
      margin: 0;
      font-size: 1rem;
    }
    .note {
      margin: 0.5rem 0 0;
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
    .section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      margin-top: 0.75rem;
    }
    .section-head:first-child {
      margin-top: 0;
    }
    h3 {
      margin: 0;
      font-size: 0.8125rem;
      color: var(--sbb-color-4);
      text-transform: uppercase;
      letter-spacing: 0.04em;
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
        <div class="facts">
          <div class="fact">
            <span class="value">{{ r.ref.id }}</span>
            <span class="label">TC_ID</span>
          </div>
          <div class="fact">
            <span class="value">{{ version() }}</span>
            <span class="label">{{ t.version }}</span>
          </div>
        </div>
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
                  @let addable = hiddenFields(tc, section.fields);
                  @if (section.section || addable.length > 0) {
                    <div class="section-head">
                      @if (section.section; as name) {
                        <h3>{{ t.sections[name] }}</h3>
                      }
                      @if (addable.length > 0) {
                        <sbb-secondary-button
                          size="s"
                          icon-name="plus-small"
                          [attr.aria-label]="t.addValue"
                          [attr.title]="t.addValue"
                          [sbbMenu]="menu"
                        />
                        <sbb-menu #menu="sbbMenu" (close)="focusRevealed()">
                          @for (spec of addable; track spec.field) {
                            <sbb-menu-button (click)="reveal(spec.field)">
                              {{ t.fields[spec.field] }}
                            </sbb-menu-button>
                          }
                        </sbb-menu>
                      }
                    </div>
                  }
                  @for (spec of shownFields(tc, section.fields); track spec.field) {
                    <app-train-characteristics-field
                      [spec]="spec"
                      [owner]="tc.fileName"
                      [value]="shownValue(tc, spec)"
                      (valueChange)="change(tc, spec.field, $event)"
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

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** The field that the plus menu added, which gets the cursor once the menu has closed. */
  private toFocus: Field | undefined;
  private readonly messages = injectMessages();
  /**
   * The fields that show without a value: those the user added with a plus or emptied. They start
   * over when another TrainCharacteristics shows.
   */
  private readonly revealed = linkedSignal<string | undefined, ReadonlySet<Field>>({
    source: () => this.trainCharacteristics()?.fileName,
    computation: () => new Set(),
  });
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

  /** The fields of a section that show: with a value, added by the user, and the `TC_RU_ID`. */
  protected shownFields(
    tc: TrainCharacteristics,
    fields: readonly TrainCharacteristicsFieldSpec[],
  ): TrainCharacteristicsFieldSpec[] {
    return fields.filter((spec) => this.shows(tc, spec));
  }

  /** The fields of a section that the plus can add. */
  protected hiddenFields(
    tc: TrainCharacteristics,
    fields: readonly TrainCharacteristicsFieldSpec[],
  ): TrainCharacteristicsFieldSpec[] {
    return fields.filter((spec) => !this.shows(tc, spec));
  }

  /** Shows an empty field. The cursor goes into it once the menu has closed. */
  protected reveal(field: Field): void {
    this.revealed.update((fields) => new Set(fields).add(field));
    this.toFocus = field;
  }

  /** The menu gives the focus back to its plus as it closes, so this runs after it. */
  protected focusRevealed(): void {
    const field = this.toFocus;
    this.toFocus = undefined;
    if (field) {
      setTimeout(() =>
        this.host.nativeElement
          .querySelector<HTMLElement>(`[id="train-characteristics-${field}"]`)
          ?.focus(),
      );
    }
  }

  /** A field the user empties stays, so that it does not vanish while they type. */
  protected change(tc: TrainCharacteristics, field: Field, value: string): void {
    this.revealed.update((fields) => new Set(fields).add(field));
    this.edit.emit({ fileName: tc.fileName, field, value });
  }

  private shows(tc: TrainCharacteristics, spec: TrainCharacteristicsFieldSpec): boolean {
    return (
      spec.field === 'ruId' ||
      tc.features[spec.field] !== undefined ||
      this.revealed().has(spec.field)
    );
  }

  /** The tab change event of Lyne carries the index of the tab the user chose. */
  protected selectTab(event: Event): void {
    const tab = TRAIN_CHARACTERISTICS_TABS[(event as Event & { activeIndex: number }).activeIndex];
    if (tab) {
      this.tabChange.emit(tab.tab);
    }
  }
}
