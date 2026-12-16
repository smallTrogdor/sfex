// PROTOTYPE (TC tab): the editable fields, shared by both variants. Throwaway.
import type { TrainCharacteristicsView, TrainFeature } from '../../data-access';
import type { Messages } from '../../util/messages/en';

export type TcField = TrainFeature | 'ruId';

export interface TcFieldSpec {
  readonly key: TcField;
  readonly label: (m: Messages) => string;
  readonly unit?: string;
  readonly number: boolean;
  readonly hint?: (m: Messages) => string;
  readonly max?: number;
}

export const TC_FIELDS: readonly TcFieldSpec[] = [
  { key: 'trainCategoryCode', label: (m) => m.prototypeTc.category, number: false, hint: (m) => m.prototypeTc.categoryHint },
  { key: 'trainLength', label: (m) => m.prototypeTc.length, unit: 'm', number: true },
  { key: 'trainMaxSpeed', label: (m) => m.prototypeTc.maxSpeed, unit: 'km/h', number: true },
  { key: 'brakedWeightPercentage', label: (m) => m.prototypeTc.braked, unit: '%', number: true, hint: (m) => m.prototypeTc.brakedHint, max: 500 },
  { key: 'ruId', label: (m) => m.prototypeTc.ruId, number: false },
];

export function fieldValue(tc: TrainCharacteristicsView, key: TcField): string | undefined {
  return key === 'ruId' ? tc.ruId || undefined : tc.features[key];
}

export function versionOf(tc: TrainCharacteristicsView): string {
  return tc.versionMinor === undefined ? tc.versionMajor : `${tc.versionMajor}.${tc.versionMinor}`;
}

export interface TcEdit {
  readonly fileName: string;
  readonly field: TcField;
  readonly value: string;
}
