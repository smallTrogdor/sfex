import { sameVersion } from './version-match';

/** Every `TC_Features` attribute of SFERA 4.00, in the order the sidebar shows them. */
export const TRAIN_FEATURES = [
  'trainCategoryCode',
  'displayName',
  'trainLength',
  'trainWeight',
  'trainMaxSpeed',
  'rollingStockType',
  'engines',
  'wagons',
  'positionOfLastPantograph',
  'brakedWeightPercentage',
  'brakingReactionTime',
  'comfortableBraking',
  'maximumRegenerativeForce',
  'maximumRegenerativeBraking',
  'comfortableAcceleration',
  'tractionReactionTime',
  'departureProcedureDuration',
  'rotatingMassFactor',
  'rolloutCoefficientA',
  'rolloutCoefficientB',
  'rolloutCoefficientC',
  'trp_ae',
  'trp_be',
  'trp_aw',
  'trp_bw',
  'NC_Train',
  'NC_CDTrain',
  'axleLoadCategory',
] as const;

/** A `TC_Features` attribute. */
export type TrainFeature = (typeof TRAIN_FEATURES)[number];

/**
 * A field of the sidebar of the TrainCharacteristics view: a `TC_Features` attribute, or the
 * `TC_RU_ID`.
 */
export type TrainCharacteristicsField = TrainFeature | 'ruId';

/** The XSD type of a field, as far as the field checks it. */
export type TrainCharacteristicsFieldType =
  | { readonly kind: 'integer'; readonly max: number }
  | { readonly kind: 'decimal'; readonly min?: number; readonly max?: number }
  | { readonly kind: 'double' }
  | { readonly kind: 'duration' }
  | { readonly kind: 'text'; readonly maxLength?: number }
  | { readonly kind: 'choice'; readonly options: readonly string[] };

export interface TrainCharacteristicsFieldSpec {
  readonly field: TrainCharacteristicsField;
  readonly type: TrainCharacteristicsFieldType;
  /** The unit the file expects, such as `m` or `km/h`. */
  readonly unit?: string;
}

export type TrainCharacteristicsTab = 'train' | 'general';
export type TrainCharacteristicsSection = 'basics' | 'brakes' | 'traction' | 'resistance' | 'etcs';

/** The tabs of the sidebar, each with its fields under section subtitles. */
export interface TrainCharacteristicsTabSpec {
  readonly tab: TrainCharacteristicsTab;
  readonly sections: readonly {
    readonly section?: TrainCharacteristicsSection;
    readonly fields: readonly TrainCharacteristicsFieldSpec[];
  }[];
}

const UNSIGNED_SHORT = { kind: 'integer', max: 65535 } as const;
const UNSIGNED_BYTE = { kind: 'integer', max: 255 } as const;
const DECIMAL = { kind: 'decimal' } as const;
const DOUBLE = { kind: 'double' } as const;
const STRING = { kind: 'text' } as const;
const DURATION = { kind: 'duration' } as const;

export const TRAIN_CHARACTERISTICS_TABS: readonly TrainCharacteristicsTabSpec[] = [
  {
    tab: 'train',
    sections: [
      {
        section: 'basics',
        fields: [
          { field: 'trainCategoryCode', type: { kind: 'text', maxLength: 10 } },
          { field: 'displayName', type: STRING },
          { field: 'trainLength', type: UNSIGNED_SHORT, unit: 'm' },
          { field: 'trainWeight', type: UNSIGNED_SHORT, unit: 't' },
          { field: 'trainMaxSpeed', type: UNSIGNED_SHORT, unit: 'km/h' },
          { field: 'rollingStockType', type: STRING },
          { field: 'engines', type: UNSIGNED_BYTE },
          { field: 'wagons', type: UNSIGNED_SHORT },
          { field: 'positionOfLastPantograph', type: DOUBLE, unit: 'm' },
        ],
      },
      {
        section: 'brakes',
        fields: [
          {
            field: 'brakedWeightPercentage',
            type: { kind: 'decimal', min: 0, max: 500 },
            unit: '%',
          },
          { field: 'brakingReactionTime', type: DURATION },
          { field: 'comfortableBraking', type: DOUBLE, unit: 'm/s²' },
          { field: 'maximumRegenerativeForce', type: DOUBLE, unit: 'N' },
          { field: 'maximumRegenerativeBraking', type: DOUBLE, unit: 'W' },
        ],
      },
      {
        section: 'traction',
        fields: [
          { field: 'comfortableAcceleration', type: DOUBLE, unit: 'm/s²' },
          { field: 'tractionReactionTime', type: UNSIGNED_SHORT, unit: 's' },
          { field: 'departureProcedureDuration', type: DURATION },
          { field: 'rotatingMassFactor', type: DECIMAL },
        ],
      },
      {
        section: 'resistance',
        fields: [
          { field: 'rolloutCoefficientA', type: DOUBLE, unit: 'N' },
          { field: 'rolloutCoefficientB', type: DOUBLE, unit: 'N·s/m' },
          { field: 'rolloutCoefficientC', type: DOUBLE, unit: 'N·s²/m²' },
          { field: 'trp_ae', type: DECIMAL },
          { field: 'trp_be', type: DECIMAL },
          { field: 'trp_aw', type: DECIMAL },
          { field: 'trp_bw', type: DECIMAL },
        ],
      },
    ],
  },
  {
    tab: 'general',
    sections: [
      { fields: [{ field: 'ruId', type: STRING }] },
      {
        section: 'etcs',
        fields: [
          {
            field: 'NC_Train',
            type: {
              kind: 'choice',
              options: ['Freight_Train_P_Position', 'Freight_Train_G_Position', 'Passenger_Train'],
            },
          },
          {
            field: 'NC_CDTrain',
            type: {
              kind: 'choice',
              options: [
                '80mm',
                '100mm',
                '130mm',
                '150mm',
                '165mm',
                '180mm',
                '210mm',
                '225mm',
                '245mm',
                '275mm',
                '300mm',
              ],
            },
          },
          {
            field: 'axleLoadCategory',
            type: {
              kind: 'choice',
              options: [
                'A',
                'HS17',
                'B1',
                'B2',
                'C2',
                'C3',
                'C4',
                'D2',
                'D3',
                'D4',
                'D4XL',
                'E4',
                'E5',
              ],
            },
          },
        ],
      },
    ],
  },
];

/** Why a field refuses what the user typed. */
export type TrainCharacteristicsValueRefusal =
  | { readonly reason: 'integer' | 'number' | 'duration' | 'choice' }
  | { readonly reason: 'range'; readonly min?: number; readonly max?: number }
  | { readonly reason: 'length'; readonly max: number };

/**
 * The value to store for what the user typed, or why the field refuses it. An empty input gives
 * an empty value, which removes the attribute. A duration becomes an XSD duration, and a decimal
 * comma becomes a point.
 */
export function parseTrainCharacteristicsValue(
  type: TrainCharacteristicsFieldType,
  input: string,
):
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false; readonly refusal: TrainCharacteristicsValueRefusal } {
  const text = input.trim();
  if (text === '') {
    return { ok: true, value: '' };
  }
  const refuse = (refusal: TrainCharacteristicsValueRefusal) => ({ ok: false, refusal }) as const;
  switch (type.kind) {
    case 'integer':
      if (!/^\+?\d+$/.test(text)) {
        return refuse({ reason: 'integer' });
      }
      return Number(text) > type.max
        ? refuse({ reason: 'range', min: 0, max: type.max })
        : { ok: true, value: String(Number(text)) };
    case 'decimal':
    case 'double': {
      const number = text.replace(',', '.');
      const pattern =
        type.kind === 'decimal'
          ? /^[+-]?(\d+\.?\d*|\.\d+)$/
          : /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;
      if (!pattern.test(number)) {
        return refuse({ reason: 'number' });
      }
      const value = Number(number);
      if (
        type.kind === 'decimal' &&
        ((type.min !== undefined && value < type.min) ||
          (type.max !== undefined && value > type.max))
      ) {
        return refuse({ reason: 'range', min: type.min, max: type.max });
      }
      return { ok: true, value: number };
    }
    case 'duration': {
      const seconds = parseDuration(text);
      return seconds === undefined
        ? refuse({ reason: 'duration' })
        : { ok: true, value: xsdDuration(seconds) };
    }
    case 'text':
      return type.maxLength !== undefined && text.length > type.maxLength
        ? refuse({ reason: 'length', max: type.maxLength })
        : { ok: true, value: text };
    case 'choice':
      return type.options.includes(text) ? { ok: true, value: text } : refuse({ reason: 'choice' });
  }
}

const UNIT_SECONDS: Readonly<Record<string, number>> = {
  h: 3600,
  std: 3600,
  min: 60,
  m: 60,
  s: 1,
  sek: 1,
  sec: 1,
};

/**
 * The seconds of a typed duration: a bare number of seconds, numbers with the units `h`, `std`,
 * `min`, `m`, `s`, `sek` or `sec`, `m:ss` or `h:mm:ss`. A comma works as a decimal point.
 * Undefined for anything else.
 */
export function parseDuration(input: string): number | undefined {
  const text = input.trim().toLowerCase().replace(/,/g, '.');
  const clock = /^(\d+):([0-5]?\d)(?::([0-5]?\d(?:\.\d+)?))?$/.exec(text);
  if (clock) {
    const [, first, second, third] = clock;
    return third === undefined
      ? Number(first) * 60 + Number(second)
      : Number(first) * 3600 + Number(second) * 60 + Number(third);
  }
  if (/^\d+(\.\d+)?$/.test(text)) {
    return Number(text);
  }
  const parts = /^(?:\s*\d+(?:\.\d+)?\s*(?:h|std|min|m|sek|sec|s)(?![a-z]))+\s*$/;
  if (!parts.test(text)) {
    return undefined;
  }
  let total = 0;
  for (const [, value, unit] of text.matchAll(
    /(\d+(?:\.\d+)?)\s*(h|std|min|m|sek|sec|s)(?![a-z])/g,
  )) {
    total += Number(value) * UNIT_SECONDS[unit];
  }
  return total;
}

/** The canonical XSD duration of the seconds, with the parts that are not zero, such as `PT1H15M`. */
export function xsdDuration(seconds: number): string {
  const { hours, minutes, rest } = split(seconds);
  const text = `${hours ? `${hours}H` : ''}${minutes ? `${minutes}M` : ''}${rest ? `${rest}S` : ''}`;
  return `PT${text || '0S'}`;
}

/**
 * A stored duration as hours, minutes and seconds, such as `1 h 15 min`, leaving out the parts
 * that are zero. A duration with years, months or days shows as it is in the file.
 */
export function formatDuration(duration: string): string {
  const match = /^PT(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(
    duration.trim(),
  );
  if (!match || duration.trim() === 'PT') {
    return duration;
  }
  const [, h = '0', m = '0', s = '0'] = match;
  const { hours, minutes, rest } = split(Number(h) * 3600 + Number(m) * 60 + Number(s));
  const parts = [
    hours ? `${hours} h` : '',
    minutes ? `${minutes} min` : '',
    rest ? `${rest} s` : '',
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : '0 s';
}

function split(seconds: number): { hours: number; minutes: number; rest: number } {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  // Rounded to milliseconds, so that 0.1 + 0.2 seconds do not show as 0.30000000000000004.
  const rest = Math.round((seconds % 60) * 1000) / 1000;
  return { hours, minutes, rest };
}

/** What a TrainCharacteristicsRef names: the identity of a TrainCharacteristics and its `TC_RU_ID`. */
export interface TrainCharacteristicsRef {
  readonly id: string;
  readonly versionMajor: string;
  readonly versionMinor?: string;
  readonly ruId: string;
}

/** A TrainCharacteristics of the Journey file set. */
export interface TrainCharacteristics extends TrainCharacteristicsRef {
  readonly fileName: string;
  /** The `TC_Features` attributes it sets. */
  readonly features: Readonly<Partial<Record<TrainFeature, string>>>;
}

type Identity = Pick<TrainCharacteristicsRef, 'id' | 'versionMajor' | 'versionMinor'>;

/** Whether both name the same TrainCharacteristics: the same `TC_ID` and both versions. */
export function sameTrainCharacteristics(a: Identity, b: Identity): boolean {
  return (
    a.id === b.id &&
    sameVersion(a.versionMajor, b.versionMajor) &&
    sameVersion(a.versionMinor, b.versionMinor)
  );
}

/**
 * One RangeLine of the TrainCharacteristics view: SegmentProfileReferences `start` up to
 * `end`, not included, in JourneyProfile order.
 */
export type TrainCharacteristicsRange =
  | {
      readonly kind: 'uncovered';
      readonly start: number;
      readonly end: number;
    }
  | {
      readonly kind: 'referenced';
      readonly start: number;
      readonly end: number;
      readonly ref: TrainCharacteristicsRef;
      /**
       * The file of the TrainCharacteristics it resolves to. Undefined when the Journey file set
       * lacks it.
       */
      readonly fileName?: string;
    };

/**
 * The ranges of the TrainCharacteristics view, from the first TrainCharacteristicsRef of each
 * SegmentProfileReference. A ref starts a range unless it names the same TrainCharacteristics as
 * the range before. The SegmentProfileReferences before the first ref form one uncovered range.
 */
export function trainCharacteristicsRanges(
  refs: readonly (TrainCharacteristicsRef | undefined)[],
  files: readonly TrainCharacteristics[],
): TrainCharacteristicsRange[] {
  const starts: { start: number; ref: TrainCharacteristicsRef }[] = [];
  refs.forEach((ref, start) => {
    const last = starts.at(-1)?.ref;
    if (ref && !(last && sameTrainCharacteristics(last, ref))) {
      starts.push({ start, ref });
    }
  });
  const ranges: TrainCharacteristicsRange[] = starts.map(({ start, ref }, index) => {
    const fileName = files.find((file) => resolves(ref, file))?.fileName;
    return {
      kind: 'referenced',
      start,
      end: starts[index + 1]?.start ?? refs.length,
      ref,
      ...(fileName === undefined ? {} : { fileName }),
    };
  });
  const firstStart = starts[0]?.start ?? refs.length;
  return firstStart > 0 || refs.length === 0
    ? [{ kind: 'uncovered', start: 0, end: firstStart }, ...ranges]
    : ranges;
}

/**
 * Whether the ref names the file: the same `TC_ID` and major version, and the same minor version
 * when the ref states one. A file without a minor version counts as minor version 0.
 */
function resolves(ref: TrainCharacteristicsRef, file: TrainCharacteristics): boolean {
  return ref.versionMinor === undefined
    ? file.id === ref.id && sameVersion(file.versionMajor, ref.versionMajor)
    : sameTrainCharacteristics({ ...file, versionMinor: file.versionMinor ?? '0' }, ref);
}
