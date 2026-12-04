/** The country code and primary location code that identify a TAF_TAP_Location. */
export interface LocationCode {
  readonly countryCode: string;
  readonly primaryLocationCode: string;
}

/** Why a location code was not changed. */
export type LocationCodeRefusal =
  | { readonly reason: 'locationCodeIncomplete' }
  | { readonly reason: 'locationCodeInUse'; readonly usedBy: string };

/** Trims both parts. Returns undefined when a part is blank. */
export function completeLocationCode(code: LocationCode): LocationCode | undefined {
  const countryCode = code.countryCode.trim();
  const primaryLocationCode = code.primaryLocationCode.trim();
  return countryCode && primaryLocationCode ? { countryCode, primaryLocationCode } : undefined;
}

/** A location is a number of metres from the start of a SegmentProfile. */
export function isLocation(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}
