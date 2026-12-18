/**
 * The version of a SegmentProfile or a TrainCharacteristics in a form where two versions that are
 * the same give the same text. Integers compare by value, so 01 and 1 are the same version. A
 * version that is not an integer matches only the same text, and a missing version matches only
 * another missing version.
 */
export function versionKey(version: string | null | undefined): string {
  if (version === null || version === undefined) {
    return 'missing';
  }
  return /^[0-9]+$/.test(version)
    ? `integer:${version.replace(/^0+(?=.)/, '')}`
    : `text:${version}`;
}

/**
 * Whether two versions of a SegmentProfile or a TrainCharacteristics are the same. See
 * UnresolvedReference.
 */
export function sameVersion(a: string | null | undefined, b: string | null | undefined): boolean {
  return versionKey(a) === versionKey(b);
}
