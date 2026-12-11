import type { ReplacedJourneyFile } from './journey-file-row';
import { isCompatibleSferaVersion } from './sfera-version';

/** Why a Skipped source file yields no Journey file. */
export type SkipReason =
  | { readonly kind: 'notWellFormed' }
  | { readonly kind: 'unsupportedRoot'; readonly root: string }
  | { readonly kind: 'noJourneyFiles' }
  | { readonly kind: 'errorReply'; readonly code?: string };

/**
 * What a file of an upload would do to the Journey. `lost` is a replacement of a Journey file
 * that differs from its Baseline. `skipped` covers a Skipped source file, a Skipped Journey file,
 * and a Journey file that a later file of the same upload replaces.
 */
export type UploadEffect = 'new' | 'replace' | 'lost' | 'skipped';

/** The effects in the order of the Upload preview: what needs the user's attention comes first. */
const EFFECT_ORDER: readonly UploadEffect[] = ['lost', 'skipped', 'replace', 'new'];

/**
 * One row of the Upload preview: a Journey file that the upload would add to the Journey, a
 * Journey file that import would keep out, or a Skipped source file.
 */
export interface UploadPreviewRow {
  /** The position of the Source file in the upload. Removing the row removes that Source file. */
  readonly sourceIndex: number;
  /** The name of the Source file the row comes from. */
  readonly sourceFile: string;
  /** The name of the Journey file. A Skipped source file has none. */
  readonly fileName?: string;
  /** The root of the Journey file, or of a Skipped source file when it is well-formed. */
  readonly root?: string;
  /** The bytes of the Journey file, or of a Skipped source file. */
  readonly size?: number;
  readonly effect: UploadEffect;
  /** The SFERA version that the Source file states. Only a message states one. */
  readonly sferaVersion?: string;
  /** Why a Skipped source file yields nothing. */
  readonly skipReason?: SkipReason;
  /** The `JP_Status` or `SP_Status` that keeps a Skipped Journey file out of the Journey. */
  readonly skippedStatus?: string;
  /** The later Journey file of the same upload that replaces this one before it enters. */
  readonly replacedBy?: string;
  /** The Journey file with the same identity that this one would replace in the Journey. */
  readonly replaced?: ReplacedJourneyFile;
  /** The name lint gave the file, when another Journey file already has that name. */
  readonly renamedFrom?: string;
  /** The names of the elements that import dropped from the reply. Only its first row has them. */
  readonly dropped?: readonly string[];
}

/** The rows in the order lost, skipped, replace, new. Rows with the same effect keep their order. */
export function sortUploadPreview(rows: readonly UploadPreviewRow[]): UploadPreviewRow[] {
  return [...rows].sort((a, b) => EFFECT_ORDER.indexOf(a.effect) - EFFECT_ORDER.indexOf(b.effect));
}

/** How many rows have each effect. */
export function countUploadEffects(
  rows: readonly UploadPreviewRow[],
): Readonly<Record<UploadEffect, number>> {
  const counts: Record<UploadEffect, number> = { lost: 0, skipped: 0, replace: 0, new: 0 };
  for (const row of rows) {
    counts[row.effect] += 1;
  }
  return counts;
}

/** Whether the row states a SFERA version whose major number differs from the one Sfera Explorer follows. */
export function hasIncompatibleSferaVersion({
  sferaVersion,
}: Pick<UploadPreviewRow, 'sferaVersion'>): boolean {
  return sferaVersion !== undefined && !isCompatibleSferaVersion(sferaVersion);
}
