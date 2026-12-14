/**
 * The Redistribution: what a change in the count of a SegmentProfile's JourneyPoints does to their
 * locations and to SP_Length, so that every JourneyPoint keeps its Journey order at a distinct
 * location inside the Location range. Locations have a resolution of 0.1 m, so the computation
 * runs in whole tenths of a metre.
 */

/** A JourneyPoint joins the SegmentProfile at `index` among its JourneyPoints, or leaves from it. */
export type JourneyPointChange =
  | { readonly kind: 'add'; readonly index: number }
  | { readonly kind: 'remove'; readonly index: number };

export interface Redistribution {
  /** The locations after the change, in Journey order. An unmoved JourneyPoint keeps its value. */
  readonly locations: readonly number[];
  /** The SP_Length after the change. */
  readonly length: number;
}

/** The mean distance between JourneyPoints when the SegmentProfile has fewer than two, in metres. */
const DEFAULT_MEAN_DISTANCE = 500;

/**
 * Runs the Redistribution for one change. `locations` are the SegmentProfile's JourneyPoints in
 * Journey order before the change, `length` its SP_Length and `floor` the largest location of any
 * element that stays in the SegmentProfile or its SegmentProfileReference.
 *
 * SP_Length is first raised to the floor. An add moves the fewest JourneyPoints: the new one gets
 * the midpoint of distinct neighbours; at a tie, a run of JourneyPoints around the change spreads
 * evenly between the nearest unmoved ones. The run may start at 0. Below the last JourneyPoint,
 * SP_Length grows rather than a JourneyPoint moves. A removal moves nothing; when the last
 * JourneyPoint leaves, SP_Length shrinks to the new last location plus the previous end gap.
 */
export function redistribute(
  locations: readonly number[],
  length: number,
  floor: number,
  change: JourneyPointChange,
): Redistribution {
  const repaired = Math.max(Number.isFinite(length) ? length : 0, floor);
  return change.kind === 'remove'
    ? remove(locations, repaired, floor, change.index)
    : add(locations, repaired, change.index);
}

function remove(
  locations: readonly number[],
  length: number,
  floor: number,
  index: number,
): Redistribution {
  const remaining = locations.filter((_, position) => position !== index);
  if (index !== locations.length - 1 || remaining.length === 0) {
    return { locations: remaining, length };
  }
  const endGap = Math.max(0, length - locations[index]);
  return {
    locations: remaining,
    length: Math.max(floor, remaining[remaining.length - 1] + endGap),
  };
}

function add(locations: readonly number[], length: number, index: number): Redistribution {
  const count = locations.length;
  const tenths = locations.map(toTenths);
  const lengthTenths = toTenths(length);
  const step = meanDistanceTenths(tenths);

  // A run of `below` JourneyPoints below the new one and `above` above it. The fewest moved win;
  // growing SP_Length is cheaper than moving one more; a run grows below the change first.
  for (let moved = 0; moved <= count; moved++) {
    let growth: Redistribution | undefined;
    for (let below = Math.min(moved, count - index); below >= 0; below--) {
      const above = moved - below;
      if (above > index) {
        continue;
      }
      const first = index - above;
      const last = index + below;
      const start = first > 0 ? tenths[first - 1] : undefined;
      const end = last < count ? tenths[last] : undefined;
      const run = moved + 1;
      // A run of several JourneyPoints may occupy an end of the Location range.
      const fromStart = start === undefined && moved > 0;
      const toEnd = end === undefined && moved > 0;
      const positions = spread(start ?? 0, end ?? lengthTenths, run, fromStart, toEnd);
      if (positions && fits(positions, start, end ?? lengthTenths, fromStart, toEnd)) {
        return assemble(locations, index, first, positions, length);
      }
      if (end === undefined && !growth) {
        const base = fromStart ? -step : (start ?? 0);
        const grown = Array.from({ length: run }, (_, position) => base + (position + 1) * step);
        growth = assemble(locations, index, first, grown, fromTenths(grown[grown.length - 1]));
      }
    }
    if (growth) {
      return growth;
    }
  }
  throw new Error('A Redistribution always places the JourneyPoint');
}

/**
 * The positions of `run` JourneyPoints spread evenly between the anchors, in tenths. An anchor
 * that is a JourneyPoint stays free; an end of the Location range that the run occupies is taken
 * by its first or last JourneyPoint.
 */
function spread(
  start: number,
  end: number,
  run: number,
  fromStart: boolean,
  toEnd: boolean,
): number[] | undefined {
  if (end <= start) {
    return undefined;
  }
  const gaps = run - 1 + (fromStart ? 0 : 1) + (toEnd ? 0 : 1);
  const offset = fromStart ? 0 : 1;
  return Array.from({ length: run }, (_, position) =>
    Math.round(start + ((position + offset) * (end - start)) / gaps),
  );
}

/** Whether the positions are strictly increasing and inside the anchors, or on an occupied end. */
function fits(
  positions: readonly number[],
  start: number | undefined,
  end: number,
  fromStart: boolean,
  toEnd: boolean,
): boolean {
  const first = positions[0];
  const last = positions[positions.length - 1];
  const afterStart = fromStart
    ? first >= 0
    : first > (start === undefined ? -1 : Math.floor(start));
  const beforeEnd = toEnd ? last <= Math.floor(end) : last < Math.ceil(end);
  return (
    afterStart &&
    beforeEnd &&
    positions.every((position, index) => index === 0 || position > positions[index - 1])
  );
}

/** The locations after the add: the run's JourneyPoints take the positions, the others stay. */
function assemble(
  locations: readonly number[],
  index: number,
  first: number,
  positions: readonly number[],
  length: number,
): Redistribution {
  const result = [...locations];
  result.splice(index, 0, NaN);
  positions.forEach((position, offset) => {
    result[first + offset] = fromTenths(position);
  });
  return { locations: result, length };
}

/** The mean distance between consecutive JourneyPoints, or the default when it has no meaning. */
function meanDistanceTenths(tenths: readonly number[]): number {
  if (tenths.length < 2) {
    return DEFAULT_MEAN_DISTANCE * 10;
  }
  const mean = Math.round((tenths[tenths.length - 1] - tenths[0]) / (tenths.length - 1));
  return mean < 1 ? DEFAULT_MEAN_DISTANCE * 10 : mean;
}

/** Tenths of a metre, with the floating-point noise of the multiplication removed. */
function toTenths(metres: number): number {
  return Math.round(metres * 10 * 1000) / 1000;
}

function fromTenths(tenths: number): number {
  return Math.round(tenths) / 10;
}
