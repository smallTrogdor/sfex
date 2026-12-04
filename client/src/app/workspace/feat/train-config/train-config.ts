import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SbbAccordion } from '@sbb-esta/lyne-angular/accordion';
import { SbbButton, SbbMiniButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import {
  SbbExpansionPanel,
  SbbExpansionPanelContent,
  SbbExpansionPanelHeader,
} from '@sbb-esta/lyne-angular/expansion-panel';
import { SbbIcon } from '@sbb-esta/lyne-angular/icon';
import { SbbError, SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbNotification } from '@sbb-esta/lyne-angular/notification';
import type { BrakeSeriesDefinition } from '../../domain';
import { FixtureStore } from '../../data-access';
import { Panel } from '../../../shared/ui/panel';

interface AdditionalBrakeSeriesDraft {
  trainSeries: string;
  brakedWeightPercentage: string;
  label: string;
}

/** DAS-Client `BrakeSeries.trainSeries` enum, in code order. */
const BRAKE_SERIES_CODES = ['A', 'R', 'N', 'D', 'O', 'W', 'S'] as const;

/**
 * Train configuration panel. Renders the identification, brakes, overrides
 * and versions groups in a four-way Lyne accordion with Identification open
 * by default. Writes every change back to `FixtureStore` so no mirrored copy
 * lives in the feature. The identification group surfaces its "need OTN or
 * TAF/TAP" rule as a field-level error, not a floating banner.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-train-config',
  templateUrl: './train-config.html',
  styleUrl: './train-config.scss',
  imports: [
    FormsModule,
    Panel,
    SbbAccordion,
    SbbButton,
    SbbError,
    SbbExpansionPanel,
    SbbExpansionPanelContent,
    SbbExpansionPanelHeader,
    SbbFormField,
    SbbIcon,
    SbbMiniButton,
    SbbNotification,
    SbbSecondaryButton,
  ],
})
export class TrainConfig {
  readonly #store = inject(FixtureStore);
  readonly #error = signal<string | null>(null);
  readonly #brakeSeriesDraft = signal<AdditionalBrakeSeriesDraft | null>(null);

  protected readonly brakeSeriesCodes = BRAKE_SERIES_CODES;
  protected readonly error = this.#error.asReadonly();
  protected readonly brakeSeriesDraft = this.#brakeSeriesDraft.asReadonly();

  protected readonly otn = computed(() => this.#store.trainConfig().trainIdentification.otn);
  protected readonly tafTap = computed(() => this.#store.trainConfig().trainIdentification.tafTap);
  protected readonly brakeSeries = computed(() => this.#store.trainConfig().brakeSeries);
  protected readonly brakedWeightDisplayValue = computed(() => {
    const value = this.brakeSeries().brakedWeightPercentage;
    // Render 0 as empty so "unset" and "zero" look distinct in the UI even
    // while the domain keeps the field required with a numeric default.
    return value === 0 ? '' : value;
  });
  protected readonly availableBrakeSeries = computed(
    () => this.#store.trainConfig().availableBrakeSeries,
  );
  protected readonly overrides = computed(() => {
    const config = this.#store.trainConfig();
    return {
      trainLength: config.trainLength,
      trainWeight: config.trainWeight,
      trainMaxSpeed: config.trainMaxSpeed,
      ruId: config.ruId,
    };
  });
  protected readonly overridesSummary = computed(() => {
    const config = this.#store.trainConfig();
    const set = (['trainLength', 'trainWeight', 'trainMaxSpeed', 'ruId'] as const).filter(
      (key) => config[key] !== undefined,
    ).length;
    if (set === 0) return 'None set';
    return `${set} set`;
  });
  protected readonly infrastructureManagerId = computed(
    () => this.#store.trainConfig().infrastructureManagerId,
  );

  protected readonly versions = computed(() => this.#store.trainConfig().versions);

  protected readonly hasIdentificationError = computed(() => {
    const otn = this.otn();
    const tafTap = this.tafTap();
    const otnFilled =
      otn.company.trim() !== '' ||
      otn.operationalTrainNumber.trim() !== '' ||
      otn.startDate.trim() !== '';
    const tafTapFilled =
      !!tafTap &&
      ((tafTap.coreId ?? '').trim() !== '' ||
        (tafTap.startDate ?? '').trim() !== '' ||
        (tafTap.variant ?? '').trim() !== '' ||
        (tafTap.timetableYear ?? '').trim() !== '');
    return !otnFilled && !tafTapFilled;
  });

  protected readonly identificationStatus = computed<'error' | 'ok'>(() =>
    this.hasIdentificationError() ? 'error' : 'ok',
  );

  protected updateInfrastructureManager(value: string): void {
    this.#store.updateTrainConfig({ infrastructureManagerId: value || undefined });
  }

  protected updateOtn(
    field: 'company' | 'operationalTrainNumber' | 'startDate',
    value: string,
  ): void {
    const otn = this.otn();
    this.#store.updateTrainConfig({
      trainIdentification: {
        ...this.#store.trainConfig().trainIdentification,
        otn: { ...otn, [field]: value },
      },
    });
  }

  protected updateTafTap(
    field: 'coreId' | 'startDate' | 'variant' | 'timetableYear',
    value: string,
  ): void {
    const current = this.#store.trainConfig().trainIdentification;
    const next = { ...(current.tafTap ?? {}), [field]: value };
    this.#store.updateTrainConfig({
      trainIdentification: { ...current, tafTap: next },
    });
  }

  protected updateBrakeSeries(
    field: 'trainSeries' | 'brakedWeightPercentage',
    value: string,
  ): void {
    const current = this.#store.trainConfig().brakeSeries;
    if (field === 'brakedWeightPercentage') {
      const parsed = value === '' || value === null || value === undefined ? 0 : Number(value);
      if (!Number.isFinite(parsed)) {
        this.#error.set('Braked weight percentage must be a number.');
        return;
      }
      this.#error.set(null);
      this.#store.updateTrainConfig({
        brakeSeries: { ...current, brakedWeightPercentage: parsed },
      });
      return;
    }
    this.#store.updateTrainConfig({ brakeSeries: { ...current, trainSeries: value } });
  }

  protected updateOverride(
    field: 'trainLength' | 'trainWeight' | 'trainMaxSpeed',
    value: string,
  ): void {
    const trimmed = (value ?? '').toString().trim();
    if (trimmed === '') {
      this.#store.updateTrainConfig({ [field]: undefined });
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      this.#error.set(`${field} must be a number.`);
      return;
    }
    this.#error.set(null);
    this.#store.updateTrainConfig({ [field]: parsed });
  }

  protected updateRuId(value: string): void {
    const trimmed = value.trim();
    this.#store.updateTrainConfig({ ruId: trimmed === '' ? undefined : trimmed });
  }

  protected updateVersion(
    kind: 'segmentProfile' | 'trainCharacteristics',
    part: 'major' | 'minor',
    value: string,
  ): void {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      this.#error.set(`${kind} ${part} version must be a number.`);
      return;
    }
    this.#error.set(null);
    const versions = this.#store.trainConfig().versions;
    this.#store.updateTrainConfig({
      versions: { ...versions, [kind]: { ...versions[kind], [part]: parsed } },
    });
  }

  // -- Date formatting -------------------------------------------------------

  /** Render an ISO (`YYYY-MM-DD`) date as `DD.MM.YYYY` for display. */
  protected formatIsoDate(value: string): string {
    if (!value) return '';
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return value;
    return `${match[3]}.${match[2]}.${match[1]}`;
  }

  /**
   * Parse a user-entered `DD.MM.YYYY` date back to ISO. Keeps unparseable
   * text as-is so the user can finish typing; validation happens on export.
   */
  protected parseDate(value: string): string {
    if (!value) return '';
    const match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(value.trim());
    if (!match) return value;
    const day = match[1].padStart(2, '0');
    const month = match[2].padStart(2, '0');
    return `${match[3]}-${month}-${day}`;
  }

  // -- Additional brake series -----------------------------------------------

  protected startBrakeSeriesDraft(): void {
    this.#brakeSeriesDraft.set({ trainSeries: 'A', brakedWeightPercentage: '', label: '' });
  }

  protected updateBrakeSeriesDraft<K extends keyof AdditionalBrakeSeriesDraft>(
    key: K,
    value: AdditionalBrakeSeriesDraft[K],
  ): void {
    const current = this.#brakeSeriesDraft();
    if (!current) return;
    this.#brakeSeriesDraft.set({ ...current, [key]: value });
  }

  protected cancelBrakeSeriesDraft(): void {
    this.#brakeSeriesDraft.set(null);
  }

  protected saveBrakeSeriesDraft(): void {
    const draft = this.#brakeSeriesDraft();
    if (!draft) return;
    const parsed = Number(draft.brakedWeightPercentage);
    if (!Number.isFinite(parsed)) {
      this.#error.set('Braked weight percentage must be a number.');
      return;
    }
    const definition: BrakeSeriesDefinition = {
      trainSeries: draft.trainSeries,
      brakedWeightPercentage: parsed,
    };
    if (draft.label.trim() !== '') definition.label = draft.label.trim();
    this.#store.addAvailableBrakeSeries(definition);
    this.#brakeSeriesDraft.set(null);
    this.#error.set(null);
  }

  protected removeAvailableBrakeSeries(index: number): void {
    this.#store.removeAvailableBrakeSeries(index);
  }
}
