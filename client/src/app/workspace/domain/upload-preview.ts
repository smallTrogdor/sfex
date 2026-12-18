import type { ReplacedJourneyFile } from './journey-file-row';
import { isCompatibleSferaVersion } from './sfera-version';

/** Why a SkippedFile yields no JourneyFile. */
export type SkipReason =
  | { readonly kind: 'notWellFormed' }
  | { readonly kind: 'unsupportedRoot'; readonly root: string }
  | { readonly kind: 'noJourneyFiles' }
  | { readonly kind: 'errorReply'; readonly code?: string };

/**
 * What a file of an upload would do to the Journey file set. `lost` is a replacement of a
 * JourneyFile that differs from its Baseline. `skipped` covers a SkippedFile, a SkippedFile, and a
 * JourneyFile that a later file of the same upload replaces.
 */
export type UploadEffect = 'new' | 'replace' | 'lost' | 'skipped';

/** The effects in the order of the UploadPreview: what needs the user's attention comes first. */
const EFFECT_ORDER: readonly UploadEffect[] = ['lost', 'skipped', 'replace', 'new'];

/**
 * One row of the UploadPreview: a JourneyFile that the upload would add to the Journey file set, a
 * JourneyFile that import would keep out, or a SkippedFile.
 */
export interface UploadPreviewRow {
  /** The position of the SourceFile in the upload. Removing the row removes that SourceFile. */
  readonly sourceIndex: number;
  /** The name of the SourceFile the row comes from. */
  readonly sourceFile: string;
  /** The name of the JourneyFile. A SkippedFile has none. */
  readonly fileName?: string;
  /** The root of the JourneyFile, or of a SkippedFile when it is well-formed. */
  readonly root?: string;
  /** The bytes of the JourneyFile, or of a SkippedFile. */
  readonly size?: number;
  readonly effect: UploadEffect;
  /** The SFERA version that the SourceFile states. Only a message states one. */
  readonly sferaVersion?: string;
  /** Why a SkippedFile yields nothing. */
  readonly skipReason?: SkipReason;
  /** The `JP_Status` or `SP_Status` that keeps a SkippedFile out of the Journey file set. */
  readonly skippedStatus?: string;
  /** The later JourneyFile of the same upload that replaces this one before it enters. */
  readonly replacedBy?: string;
  /** The JourneyFile with the same identity that this one would replace in the Journey file set. */
  readonly replaced?: ReplacedJourneyFile;
  /** The name lint gave the file, when another JourneyFile already has that name. */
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
