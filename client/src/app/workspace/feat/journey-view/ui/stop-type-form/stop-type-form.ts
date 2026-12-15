import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { SbbAutocomplete } from '@sbb-esta/lyne-angular/autocomplete';
import { SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbFormField, SbbHint } from '@sbb-esta/lyne-angular/form-field';
import { SbbOption } from '@sbb-esta/lyne-angular/option';
import { SbbRadioButton } from '@sbb-esta/lyne-angular/radio-button';
import { SbbRadioButtonGroup } from '@sbb-esta/lyne-angular/radio-button-group';
import {
  canHaveStopType,
  STOP_ACTIVITIES,
  STOP_SKIP_PASS,
  type ServicePoint,
  type StopSkipPass,
  type StopType,
} from '../../../../domain';
import { injectMessages } from '../../../../util';

/** An optional `xs:boolean` as a radio value: not stated, yes or no. */
type Stated = 'unset' | 'true' | 'false';

const FLAGS = ['mandatoryStop', 'plannedStop'] as const;
const STATED: readonly Stated[] = ['unset', 'true', 'false'];

/**
 * The Type tab of a Service Point: stop, skip or pass, and the Stop type of a stop. Each field
 * emits on change.
 */
@Component({
  imports: [
    SbbAutocomplete,
    SbbFormField,
    SbbHint,
    SbbOption,
    SbbRadioButton,
    SbbRadioButtonGroup,
    SbbSecondaryButton,
  ],
  selector: 'app-stop-type-form',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    sbb-form-field {
      width: 100%;
    }
    .heading {
      display: flex;
      justify-content: space-between;
      align-items: center;
      min-height: 2.5rem;
      margin-top: 0.5rem;
    }
    h3 {
      margin: 0;
      font-size: 0.875rem;
    }
    .note {
      margin: 0;
      font-size: 0.875rem;
      color: var(--sbb-color-4);
    }
    .flag {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      font-size: 0.875rem;
    }
  `,
  template: `
    @let sp = servicePoint();
    @let form = m().stopTypeForm;
    <sbb-radio-button-group
      orientation="horizontal"
      size="s"
      [attr.aria-label]="m().journeyPointForm.stopSkipPass"
      [value]="sp.stopSkipPass ?? null"
      (change)="stopSkipPassChange.emit(value($event))"
    >
      @for (option of stopSkipPass; track option) {
        <sbb-radio-button [value]="option">{{ m().terms.stopSkipPass[option] }}</sbb-radio-button>
      }
    </sbb-radio-button-group>
    <div class="heading">
      <h3>{{ form.stopType }}</h3>
      @if (stopTypeAllowed()) {
        @if (sp.stopType) {
          <sbb-secondary-button size="s" icon-name="trash-small" (click)="removeStopType.emit()">
            {{ form.remove }}
          </sbb-secondary-button>
        } @else {
          <sbb-secondary-button size="s" icon-name="plus-small" (click)="addStopType.emit()">
            {{ form.add }}
          </sbb-secondary-button>
        }
      }
    </div>
    @if (!stopTypeAllowed()) {
      <p class="note">{{ form.onlyStop }}</p>
    } @else if (sp.stopType; as stopType) {
      <sbb-form-field size="s">
        <label for="stop-type-activity">{{ form.activity }}</label>
        <input
          id="stop-type-activity"
          [value]="activityText()(stopType.activity)"
          (input)="query.set(value($event))"
          (change)="typedActivity($event)"
        />
        <sbb-autocomplete>
          @for (code of activities(); track code) {
            <sbb-option [value]="activityText()(code)" (optionSelected)="patch({ activity: code })">
              {{ activityText()(code) }}
            </sbb-option>
          }
        </sbb-autocomplete>
        <sbb-hint>{{ form.activityHint }}</sbb-hint>
      </sbb-form-field>
      @for (flag of flags; track flag) {
        <div class="flag">
          <span [id]="'stop-type-' + flag">{{ form[flag] }}</span>
          <sbb-radio-button-group
            orientation="horizontal"
            size="s"
            [attr.aria-labelledby]="'stop-type-' + flag"
            [value]="stated(stopType[flag])"
            (change)="patchFlag(flag, value($event))"
          >
            @for (option of statedOptions; track option) {
              <sbb-radio-button [value]="option">{{ statedLabel(option) }}</sbb-radio-button>
            }
          </sbb-radio-button-group>
        </div>
      }
    }
  `,
})
export class StopTypeForm {
  readonly servicePoint = input.required<ServicePoint>();

  readonly stopSkipPassChange = output<StopSkipPass>();
  readonly addStopType = output();
  readonly stopTypeChange = output<StopType>();
  readonly removeStopType = output();

  protected readonly m = injectMessages();
  protected readonly stopSkipPass = STOP_SKIP_PASS;
  protected readonly flags = FLAGS;
  protected readonly statedOptions = STATED;

  protected readonly stopTypeAllowed = computed(() =>
    canHaveStopType(this.servicePoint().stopSkipPass),
  );

  /** What the user typed into the activity field. Another Service Point starts without it. */
  protected readonly query = linkedSignal({
    source: () => this.servicePoint().key,
    computation: () => '',
  });

  /** An activity as its code and its meaning, or as the code when it has no meaning. */
  protected readonly activityText = computed(() => {
    const labels = this.m().terms.stopActivities;
    return (code: string) => {
      const label = labels[code];
      return label ? `${code} · ${label}` : code;
    };
  });

  /**
   * The standard activities that match what the user typed, by code or word. Lyne's autocomplete
   * does not filter its options. A code of the file without a label comes first, so it stays.
   */
  protected readonly activities = computed(() => {
    const current = this.servicePoint().stopType?.activity;
    const codes =
      current !== undefined && !STOP_ACTIVITIES.includes(current)
        ? [current, ...STOP_ACTIVITIES]
        : STOP_ACTIVITIES;
    const query = this.query().trim().toLowerCase();
    const text = this.activityText();
    return codes.filter((code) => text(code).toLowerCase().includes(query));
  });

  protected value<T extends string>(event: Event): T {
    return (event.target as HTMLInputElement).value as T;
  }

  protected stated(value: boolean | undefined): Stated {
    return value === undefined ? 'unset' : value ? 'true' : 'false';
  }

  protected patchFlag(flag: (typeof FLAGS)[number], value: Stated): void {
    this.patch({ [flag]: value === 'unset' ? undefined : value === 'true' });
  }

  protected statedLabel(option: Stated): string {
    const m = this.m().stopTypeForm;
    return { unset: m.notStated, true: m.yes, false: m.no }[option];
  }

  protected patch(change: Partial<StopType>): void {
    const stopType = this.servicePoint().stopType;
    if (stopType) {
      this.stopTypeChange.emit({ ...stopType, ...change });
    }
  }

  /**
   * Typed text that matches one activity alone, by code or word, sets it. Other text gives way to
   * the stored activity again.
   */
  protected typedActivity(event: Event): void {
    const target = event.target as HTMLInputElement;
    const matches = this.activities();
    const current = this.servicePoint().stopType?.activity ?? '';
    const code = target.value.split('·')[0].trim();
    const next = matches.includes(code) ? code : matches.length === 1 ? matches[0] : current;
    this.query.set('');
    target.value = this.activityText()(next);
    if (next !== current) {
      this.patch({ activity: next });
    }
  }
}
