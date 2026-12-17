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

export type TcGroup = 'basics' | 'braking' | 'driving' | 'resistance' | 'etcs';

export const GROUP_LABELS: Readonly<Record<TcGroup | 'train' | 'general', Labels>> = {
  train: { en: 'Train', de: 'Zug', fr: 'Train', it: 'Treno' },
  general: { en: 'General', de: 'Allgemein', fr: 'Général', it: 'Generale' },
  basics: { en: 'Basics', de: 'Grunddaten', fr: 'Données de base', it: 'Dati di base' },
  braking: { en: 'Brakes', de: 'Bremsen', fr: 'Freins', it: 'Freni' },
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
  brakingReactionTime: { key: 'brakingReactionTime', type: { kind: 'duration' },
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
  departureProcedureDuration: { key: 'departureProcedureDuration', type: { kind: 'duration' },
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

export interface TcSection {
  readonly group?: TcGroup;
  readonly fields: readonly TcFieldSpec[];
}

/** The two tabs of the sidebar, each with sections under a subtitle. */
export const TC_TABS: readonly { readonly tab: 'train' | 'general'; readonly sections: readonly TcSection[] }[] = [
  {
    tab: 'train',
    sections: [
      { group: 'basics', fields: ['trainCategoryCode', 'displayName', 'trainLength', 'trainWeight', 'trainMaxSpeed', 'rollingStockType', 'engines', 'wagons', 'positionOfLastPantograph'].map((k) => F[k]) },
      { group: 'braking', fields: ['brakedWeightPercentage', 'brakingReactionTime', 'comfortableBraking', 'maximumRegenerativeForce', 'maximumRegenerativeBraking'].map((k) => F[k]) },
      { group: 'driving', fields: ['comfortableAcceleration', 'tractionReactionTime', 'departureProcedureDuration', 'rotatingMassFactor'].map((k) => F[k]) },
      { group: 'resistance', fields: ['rolloutCoefficientA', 'rolloutCoefficientB', 'rolloutCoefficientC', 'trp_ae', 'trp_be', 'trp_aw', 'trp_bw'].map((k) => F[k]) },
    ],
  },
  {
    tab: 'general',
    sections: [
      { fields: [F['ruId']] },
      { group: 'etcs', fields: ['NC_Train', 'NC_CDTrain', 'axleLoadCategory'].map((k) => F[k]) },
    ],
  },
];

/** Seconds from an XSD duration such as `PT1H30M` or `PT0.8S`. Undefined when it has years, months or days. */
export function durationSeconds(iso: string): number | undefined {
  const match = /^PT(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(iso);
  if (!match || iso === 'PT') return undefined;
  return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
}

/** `1 h 30 min 5 s`, leaving out the parts that are zero. */
export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const min = Math.floor((seconds % 3600) / 60);
  const s = Math.round((seconds % 60) * 1000) / 1000;
  const parts = [h && `${h} h`, min && `${min} min`, s && `${s} s`].filter(Boolean);
  return parts.length ? parts.join(' ') : '0 s';
}

/**
 * Seconds from what the user typed: `45`, `45 s`, `2 min 30 s`, `1 h 15 min`, `1.5 h`, `1:30` (minutes
 * and seconds) or `1:30:00` (hours, minutes and seconds). A comma works as decimal point.
 */
export function parseDuration(input: string): number | undefined {
  const text = input.trim().toLowerCase().replace(/,/g, '.');
  const clock = /^(\d+):([0-5]?\d)(?::([0-5]?\d(?:\.\d+)?))?$/.exec(text);
  if (clock) {
    return clock[3] === undefined
      ? Number(clock[1]) * 60 + Number(clock[2])
      : Number(clock[1]) * 3600 + Number(clock[2]) * 60 + Number(clock[3]);
  }
  if (/^\d+(?:\.\d+)?$/.test(text)) return Number(text);
  const unit = /(\d+(?:\.\d+)?)\s*(h|std|min|m|s|sek|sec)\b/g;
  let total = 0;
  let consumed = '';
  for (const [whole, value, name] of text.matchAll(unit)) {
    total += Number(value) * (name === 'h' || name === 'std' ? 3600 : name === 'min' || name === 'm' ? 60 : 1);
    consumed += whole;
  }
  return consumed.replace(/\s/g, '') === text.replace(/\s/g, '') && consumed ? total : undefined;
}

/** `PT1H15M`, leaving out the parts that are zero. */
export function isoDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const min = Math.floor((seconds % 3600) / 60);
  const s = Math.round((seconds % 60) * 1000) / 1000;
  const text = `${h ? `${h}H` : ''}${min ? `${min}M` : ''}${s ? `${s}S` : ''}`;
  return `PT${text || '0S'}`;
}

/** The text a field shows for its stored value. A duration shows in hours, minutes and seconds. */
export function fieldValue(tc: TrainCharacteristicsView, spec: TcFieldSpec): string | undefined {
  const raw = spec.key === 'ruId' ? tc.ruId || undefined : tc.features[spec.key];
  if (raw !== undefined && spec.type.kind === 'duration') {
    const seconds = durationSeconds(raw);
    return seconds === undefined ? raw : formatDuration(seconds);
  }
  return raw;
}

/** The value to store, or an error key when the field refuses it. Empty clears the attribute. */
export function parseField(
  spec: TcFieldSpec,
  input: string,
): { readonly value: string } | { readonly error: 'integer' | 'number' | 'range' | 'length' | 'duration' } {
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
      const seconds = parseDuration(value);
      return seconds === undefined ? { error: 'duration' } : { value: isoDuration(seconds) };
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
