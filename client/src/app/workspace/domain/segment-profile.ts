/** An `SP_Length` is a whole number of metres greater than 0. */
export function isSegmentProfileLength(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}
