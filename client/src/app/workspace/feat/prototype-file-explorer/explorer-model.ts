// PROTOTYPE, throwaway. Shared shapes and texts of the file explorer variants.
import type { ImportRow, JourneyFileRoot, SkipReason } from '../../domain';

export type VariantKey = 'A' | 'B' | 'C' | 'D';

export const VARIANTS: readonly { readonly key: VariantKey; readonly name: string }[] = [
  { key: 'D', name: 'Merged A and C' },
  { key: 'A', name: 'Grouped list' },
  { key: 'B', name: 'Journey outline' },
  { key: 'C', name: 'List and detail' },
];

/** What the Add Journey files flow starts with. */
export interface AddPreset {
  readonly journeyProfile: boolean;
  readonly trainCharacteristics: boolean;
  /** One SegmentProfile per entry. A missing SegmentProfile gives the SP_ID of its reference. */
  readonly segmentIds: readonly string[];
}

export const EMPTY_PRESET: AddPreset = {
  journeyProfile: false,
  trainCharacteristics: false,
  segmentIds: [],
};

/** What the user asked the Add Journey files flow to create. */
export interface AddRequest {
  readonly journeyProfile: boolean;
  readonly trainCharacteristics: boolean;
  readonly segments: readonly { readonly id: string; readonly length: string }[];
  readonly imId: string;
  readonly ruId: string;
}

/** A warning about the Journey as a whole, with the file that Add Journey files would create. */
export interface JourneyWarning {
  readonly message: string;
  readonly hint?: string;
  readonly add?: 'journeyProfile' | 'trainCharacteristics';
}

export const ROOT_LABELS: Record<JourneyFileRoot, string> = {
  JourneyProfile: 'JourneyProfile',
  SegmentProfile: 'SegmentProfiles',
  TrainCharacteristics: 'TrainCharacteristics',
  RelatedTrainInformation: 'RelatedTrainInformation',
  G2B_EventPayload: 'Event payloads',
};

/** What lint reports on the file, such as "2 errors, 1 warning". Empty when it reports nothing. */
export function describeDiagnostics({ diagnostics }: ImportRow): string {
  if (!diagnostics) {
    return '';
  }
  const errors = diagnostics.errors === 1 ? '1 error' : `${diagnostics.errors} errors`;
  const warnings = diagnostics.warnings === 1 ? '1 warning' : `${diagnostics.warnings} warnings`;
  return [
    ...(diagnostics.errors > 0 ? [errors] : []),
    ...(diagnostics.warnings > 0 ? [warnings] : []),
  ].join(', ');
}

export type EffectTone = 'new' | 'replace' | 'lost' | 'skipped';

/** What a file of the waiting upload would do to the Journey. */
export function describeEffect(row: ImportRow): {
  readonly text: string;
  readonly tone: EffectTone;
} {
  if (row.skipReason) {
    return { text: `Skipped. ${describeSkipReason(row.skipReason)}`, tone: 'skipped' };
  }
  if (row.skippedStatus !== undefined) {
    return { text: `Skipped. Its status is ${row.skippedStatus}`, tone: 'skipped' };
  }
  if (row.replacedBy !== undefined) {
    return { text: `Skipped. ${row.replacedBy} of this upload replaces it`, tone: 'skipped' };
  }
  const renamed = row.renamedFrom === undefined ? '' : `. Renamed from ${row.renamedFrom}`;
  if (row.replaced?.edited) {
    return {
      text: `Replaces ${row.replaced.fileName}. Your edits to that file are lost${renamed}`,
      tone: 'lost',
    };
  }
  if (row.replaced) {
    return { text: `Replaces ${row.replaced.fileName}${renamed}`, tone: 'replace' };
  }
  return { text: `New${renamed}`, tone: 'new' };
}

function describeSkipReason(reason: SkipReason): string {
  switch (reason.kind) {
    case 'notWellFormed':
      return 'It is not well-formed XML';
    case 'unsupportedRoot':
      return `Its root ${reason.root} is not supported`;
    case 'noJourneyFiles':
      return 'It carries no Journey files';
    case 'errorReply':
      return reason.code === undefined
        ? 'The reply reports an error'
        : `The reply reports error ${reason.code}`;
  }
}

export function formatSize(bytes: number | undefined): string {
  if (bytes === undefined) {
    return '';
  }
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} kB`;
}

const ID_CHARACTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** A prefix plus 20 random characters, as #95 decided for the ID of a created file. */
export function randomId(prefix: string): string {
  const values = crypto.getRandomValues(new Uint8Array(20));
  return (
    prefix + Array.from(values, (value) => ID_CHARACTERS[value % ID_CHARACTERS.length]).join('')
  );
}
