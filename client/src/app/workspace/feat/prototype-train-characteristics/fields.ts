// PROTOTYPE (TC view): every TC_Features attribute the sidebar edits, with its XSD type, its group
// and its label per language. Throwaway.
import type { Language } from '../../../shared/util';
import type { TrainCharacteristicsView } from '../../data-access';

/** A TC_Features attribute name, or `ruId` for the TC_RU_ID element. */
export type TcField = string;

type Labels = Readonly<Record<Language, string>>;

export type TcFieldType =
  | { readonly kind: 'integer'; readonly max: number }
  | { readonly kind: 'decimal'; readonly min?: number; readonly max?: number }
  | { readonly kind: 'duration' }
  | { readonly kind: 'text'; readonly maxLength?: number }
  | { readonly kind: 'choice'; readonly options: readonly string[] };

export interface TcFieldSpec {
  readonly key: TcField;
  readonly label: Labels;
  readonly unit?: string;
  readonly type: TcFieldType;
  /** Whether das_client and TMS VAD use it. */
  readonly basic?: boolean;
}

export type TcGroup = 'train' | 'braking' | 'driving' | 'resistance' | 'etcs';

export const GROUP_LABELS: Readonly<Record<TcGroup | 'basic' | 'advanced', Labels>> = {
  basic: { en: 'Basic', de: 'Basis', fr: 'Base', it: 'Base' },
  advanced: { en: 'Advanced', de: 'Erweitert', fr: 'Avancé', it: 'Avanzate' },
  train: { en: 'Train', de: 'Zug', fr: 'Train', it: 'Treno' },
  braking: { en: 'Braking', de: 'Bremsen', fr: 'Freinage', it: 'Frenatura' },
  driving: { en: 'Traction', de: 'Traktion', fr: 'Traction', it: 'Trazione' },
  resistance: { en: 'Resistance', de: 'Widerstand', fr: 'Résistance', it: 'Resistenza' },
  etcs: { en: 'ETCS', de: 'ETCS', fr: 'ETCS', it: 'ETCS' },
};

const USHORT = { kind: 'integer', max: 65535 } as const;
const DOUBLE = { kind: 'decimal' } as const;

const F: Readonly<Record<string, TcFieldSpec>> = {
  trainCategoryCode: { key: 'trainCategoryCode', basic: true, type: { kind: 'text', maxLength: 10 },
    label: { en: 'Train category', de: 'Zugkategorie', fr: 'Catégorie de train', it: 'Categoria del treno' } },
  trainLength: { key: 'trainLength', basic: true, unit: 'm', type: USHORT,
    label: { en: 'Train length', de: 'Zuglänge', fr: 'Longueur du train', it: 'Lunghezza del treno' } },
  trainMaxSpeed: { key: 'trainMaxSpeed', basic: true, unit: 'km/h', type: USHORT,
    label: { en: 'Maximum speed', de: 'Höchstgeschwindigkeit', fr: 'Vitesse maximale', it: 'Velocità massima' } },
  brakedWeightPercentage: { key: 'brakedWeightPercentage', basic: true, unit: '%', type: { kind: 'decimal', min: 0, max: 500 },
    label: { en: 'Braked weight percentage', de: 'Bremsgewichtsprozente', fr: 'Pourcentage de masse freinée', it: 'Percentuale di peso frenato' } },
  ruId: { key: 'ruId', basic: true, type: { kind: 'text' },
    label: { en: 'Railway undertaking (TC_RU_ID)', de: 'Eisenbahnverkehrsunternehmen (TC_RU_ID)', fr: 'Entreprise ferroviaire (TC_RU_ID)', it: 'Impresa ferroviaria (TC_RU_ID)' } },
  displayName: { key: 'displayName', type: { kind: 'text' },
    label: { en: 'Name shown to the driver', de: 'Anzeigename für Lokpersonal', fr: 'Nom affiché au mécanicien', it: 'Nome mostrato al macchinista' } },
  rollingStockType: { key: 'rollingStockType', type: { kind: 'text' },
    label: { en: 'Rolling stock', de: 'Rollmaterial', fr: 'Matériel roulant', it: 'Materiale rotabile' } },
  trainWeight: { key: 'trainWeight', unit: 't', type: USHORT,
    label: { en: 'Train weight', de: 'Zuggewicht', fr: 'Masse du train', it: 'Peso del treno' } },
  engines: { key: 'engines', type: { kind: 'integer', max: 255 },
    label: { en: 'Engines', de: 'Triebfahrzeuge', fr: 'Engins moteurs', it: 'Mezzi di trazione' } },
  wagons: { key: 'wagons', type: USHORT,
    label: { en: 'Wagons', de: 'Wagen', fr: 'Voitures et wagons', it: 'Carri e carrozze' } },
  positionOfLastPantograph: { key: 'positionOfLastPantograph', unit: 'm', type: DOUBLE,
    label: { en: 'Position of the last pantograph', de: 'Position des letzten Stromabnehmers', fr: 'Position du dernier pantographe', it: 'Posizione dell’ultimo pantografo' } },
  brakingReactionTime: { key: 'brakingReactionTime', unit: 's', type: { kind: 'duration' },
    label: { en: 'Braking reaction time', de: 'Bremsansprechzeit', fr: 'Temps de réponse du frein', it: 'Tempo di risposta del freno' } },
  comfortableBraking: { key: 'comfortableBraking', unit: 'm/s²', type: DOUBLE,
    label: { en: 'Comfortable braking', de: 'Komfortbremsung', fr: 'Freinage confortable', it: 'Frenatura confortevole' } },
  maximumRegenerativeForce: { key: 'maximumRegenerativeForce', unit: 'N', type: DOUBLE,
    label: { en: 'Maximum regenerative force', de: 'Maximale Rekuperationskraft', fr: 'Force de récupération maximale', it: 'Forza di recupero massima' } },
  maximumRegenerativeBraking: { key: 'maximumRegenerativeBraking', unit: 'W', type: DOUBLE,
    label: { en: 'Maximum regenerative power', de: 'Maximale Rekuperationsleistung', fr: 'Puissance de récupération maximale', it: 'Potenza di recupero massima' } },
  comfortableAcceleration: { key: 'comfortableAcceleration', unit: 'm/s²', type: DOUBLE,
    label: { en: 'Comfortable acceleration', de: 'Komfortbeschleunigung', fr: 'Accélération confortable', it: 'Accelerazione confortevole' } },
  tractionReactionTime: { key: 'tractionReactionTime', unit: 's', type: USHORT,
    label: { en: 'Traction reaction time', de: 'Zugkraftansprechzeit', fr: 'Temps de réponse de la traction', it: 'Tempo di risposta della trazione' } },
  departureProcedureDuration: { key: 'departureProcedureDuration', unit: 's', type: { kind: 'duration' },
    label: { en: 'Departure procedure', de: 'Dauer der Abfahrprozedur', fr: 'Durée de la procédure de départ', it: 'Durata della procedura di partenza' } },
  rotatingMassFactor: { key: 'rotatingMassFactor', type: DOUBLE,
    label: { en: 'Rotating mass factor', de: 'Massenfaktor', fr: 'Facteur de masses tournantes', it: 'Fattore delle masse rotanti' } },
  rolloutCoefficientA: { key: 'rolloutCoefficientA', unit: 'N', type: DOUBLE,
    label: { en: 'Running resistance A', de: 'Fahrwiderstand A', fr: 'Résistance à l’avancement A', it: 'Resistenza all’avanzamento A' } },
  rolloutCoefficientB: { key: 'rolloutCoefficientB', unit: 'N·s/m', type: DOUBLE,
    label: { en: 'Running resistance B', de: 'Fahrwiderstand B', fr: 'Résistance à l’avancement B', it: 'Resistenza all’avanzamento B' } },
  rolloutCoefficientC: { key: 'rolloutCoefficientC', unit: 'N·s²/m²', type: DOUBLE,
    label: { en: 'Running resistance C', de: 'Fahrwiderstand C', fr: 'Résistance à l’avancement C', it: 'Resistenza all’avanzamento C' } },
  trp_ae: { key: 'trp_ae', type: DOUBLE,
    label: { en: 'Tunnel coefficient a, engines', de: 'Tunnelkoeffizient a, Triebfahrzeuge', fr: 'Coefficient tunnel a, engins', it: 'Coefficiente galleria a, mezzi di trazione' } },
  trp_be: { key: 'trp_be', type: DOUBLE,
    label: { en: 'Tunnel coefficient b, engines', de: 'Tunnelkoeffizient b, Triebfahrzeuge', fr: 'Coefficient tunnel b, engins', it: 'Coefficiente galleria b, mezzi di trazione' } },
  trp_aw: { key: 'trp_aw', type: DOUBLE,
    label: { en: 'Tunnel coefficient a, wagons', de: 'Tunnelkoeffizient a, Wagen', fr: 'Coefficient tunnel a, wagons', it: 'Coefficiente galleria a, carri' } },
  trp_bw: { key: 'trp_bw', type: DOUBLE,
    label: { en: 'Tunnel coefficient b, wagons', de: 'Tunnelkoeffizient b, Wagen', fr: 'Coefficient tunnel b, wagons', it: 'Coefficiente galleria b, carri' } },
  NC_Train: { key: 'NC_Train', type: { kind: 'choice', options: ['Passenger_Train', 'Freight_Train_P_Position', 'Freight_Train_G_Position'] },
    label: { en: 'Train category (NC_TRAIN)', de: 'Zugkategorie (NC_TRAIN)', fr: 'Catégorie de train (NC_TRAIN)', it: 'Categoria del treno (NC_TRAIN)' } },
  NC_CDTrain: { key: 'NC_CDTrain', type: { kind: 'choice', options: ['80mm', '100mm', '130mm', '150mm', '165mm', '180mm', '210mm', '225mm', '245mm', '275mm', '300mm'] },
    label: { en: 'Cant deficiency (NC_CDTRAIN)', de: 'Überhöhungsfehlbetrag (NC_CDTRAIN)', fr: 'Insuffisance de dévers (NC_CDTRAIN)', it: 'Insufficienza di sopraelevazione (NC_CDTRAIN)' } },
  axleLoadCategory: { key: 'axleLoadCategory', type: { kind: 'choice', options: ['A', 'HS17', 'B1', 'B2', 'C2', 'C3', 'C4', 'D2', 'D3', 'D4', 'D4XL', 'E4', 'E5'] },
    label: { en: 'Axle load category', de: 'Achslastkategorie', fr: 'Catégorie de charge à l’essieu', it: 'Categoria di carico per asse' } },
};

/** Variant A: one tab per topic. */
export const TABS_BY_TOPIC: readonly { readonly group: TcGroup; readonly fields: readonly TcFieldSpec[] }[] = [
  { group: 'train', fields: ['trainCategoryCode', 'ruId', 'trainLength', 'trainWeight', 'trainMaxSpeed', 'displayName', 'rollingStockType', 'engines', 'wagons', 'positionOfLastPantograph'].map((k) => F[k]) },
  { group: 'braking', fields: ['brakedWeightPercentage', 'brakingReactionTime', 'comfortableBraking', 'maximumRegenerativeForce', 'maximumRegenerativeBraking'].map((k) => F[k]) },
  { group: 'driving', fields: ['comfortableAcceleration', 'tractionReactionTime', 'departureProcedureDuration', 'rotatingMassFactor'].map((k) => F[k]) },
  { group: 'resistance', fields: ['rolloutCoefficientA', 'rolloutCoefficientB', 'rolloutCoefficientC', 'trp_ae', 'trp_be', 'trp_aw', 'trp_bw'].map((k) => F[k]) },
  { group: 'etcs', fields: ['NC_Train', 'NC_CDTrain', 'axleLoadCategory'].map((k) => F[k]) },
];

/** Variant B: what das_client uses first, the rest under headings in a second tab. */
export const BASIC_FIELDS: readonly TcFieldSpec[] = ['trainCategoryCode', 'trainLength', 'trainMaxSpeed', 'brakedWeightPercentage', 'ruId'].map((k) => F[k]);
export const ADVANCED_SECTIONS = TABS_BY_TOPIC.map(({ group, fields }) => ({
  group,
  fields: fields.filter((field) => !field.basic),
}));

/** A duration of whole or decimal seconds, as `PT12S` or `PT1.5S`. */
export function fieldValue(tc: TrainCharacteristicsView, spec: TcFieldSpec): string | undefined {
  const raw = spec.key === 'ruId' ? tc.ruId || undefined : tc.features[spec.key];
  if (raw !== undefined && spec.type.kind === 'duration') {
    const match = /^PT(?:(\d+)M)?(\d+(?:\.\d+)?)?S?$/.exec(raw);
    return match ? String(Number(match[1] ?? 0) * 60 + Number(match[2] ?? 0)) : raw;
  }
  return raw;
}

/** The value to store, or an error key when the field refuses it. Empty clears the attribute. */
export function parseField(
  spec: TcFieldSpec,
  input: string,
): { readonly value: string } | { readonly error: 'integer' | 'number' | 'range' | 'length' } {
  const value = input.trim();
  if (value === '') {
    return { value };
  }
  const type = spec.type;
  switch (type.kind) {
    case 'integer':
      if (!/^\d+$/.test(value)) return { error: 'integer' };
      return Number(value) > type.max ? { error: 'range' } : { value };
    case 'decimal': {
      const n = Number(value);
      if (!Number.isFinite(n)) return { error: 'number' };
      if ((type.min !== undefined && n < type.min) || (type.max !== undefined && n > type.max))
        return { error: 'range' };
      return { value };
    }
    case 'duration': {
      const n = Number(value);
      return Number.isFinite(n) && n >= 0 ? { value: `PT${value}S` } : { error: 'number' };
    }
    case 'text':
      return type.maxLength !== undefined && value.length > type.maxLength ? { error: 'length' } : { value };
    case 'choice':
      return { value };
  }
}

export interface TcEdit {
  readonly fileName: string;
  readonly field: TcField;
  readonly value: string;
}
