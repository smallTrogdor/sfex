/**
 * The locations of `count` JourneyPoints spread evenly strictly between `start` and `end`, in
 * order and rounded to whole metres. A range shorter than the count gives equal locations, never
 * a reversed order.
 */
export function spreadEvenly(count: number, start: number, end: number): number[] {
  return Array.from({ length: count }, (_, index) =>
    Math.round(start + ((end - start) * (index + 1)) / (count + 1)),
  );
}
