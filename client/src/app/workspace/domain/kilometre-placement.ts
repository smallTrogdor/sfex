/**
 * The placement rule of the Kilometre reference: what kilometre a JourneyPoint gets when a change
 * puts it at a new location. Client ADR 0005 decides it.
 */

/** A KilometreReferencePoint that did not move: its location and its `kmRef`. */
export interface KilometreAnchor {
  readonly location: number;
  readonly kmRef: number;
}

/** The anchors that share one location. A line change gives a location several. */
interface AnchorGroup {
  readonly location: number;
  /** The first anchor of the location in document order, which counts for locations below it. */
  readonly first: number;
  /** The last anchor of the location in document order, which counts for locations above it. */
  readonly last: number;
}

/** A kilometre is 1000 m. */
const METRES_PER_KILOMETRE = 1000;

/**
 * The `kmRef` of each location, in the same order. Between two anchors with distinct locations it
 * is linear in the location, beyond the first or last anchor it follows the nearest two, and with
 * one anchor it is the anchor's value plus the distance. Undefined without an anchor: the caller
 * keeps the value it has, or writes none. The anchors come in document order, which breaks the
 * tie of anchors at one location. A result has at most four decimals, which is 0.1 m.
 */
export function placeKilometres(
  anchors: readonly KilometreAnchor[],
  locations: readonly number[],
): (number | undefined)[] {
  const groups = groupByLocation(anchors);
  return locations.map((location) => {
    const kmRef = groups.length > 0 ? interpolate(groups, location) : undefined;
    return kmRef === undefined ? undefined : Math.round(kmRef * 1e4) / 1e4;
  });
}

function groupByLocation(anchors: readonly KilometreAnchor[]): AnchorGroup[] {
  const sorted = anchors
    .map((anchor, order) => ({ anchor, order }))
    .sort((a, b) => a.anchor.location - b.anchor.location || a.order - b.order);
  const groups: { location: number; first: number; last: number }[] = [];
  for (const { anchor } of sorted) {
    const group = groups[groups.length - 1];
    if (group?.location === anchor.location) {
      group.last = anchor.kmRef;
    } else {
      groups.push({ location: anchor.location, first: anchor.kmRef, last: anchor.kmRef });
    }
  }
  return groups;
}

function interpolate(groups: readonly AnchorGroup[], location: number): number {
  const first = groups[0];
  const last = groups[groups.length - 1];
  if (groups.length === 1) {
    return location > first.location
      ? first.last + (location - first.location) / METRES_PER_KILOMETRE
      : first.first + (location - first.location) / METRES_PER_KILOMETRE;
  }
  if (location <= first.location) {
    return first.first + slope(groups, 0) * (location - first.location);
  }
  if (location > last.location) {
    return last.last + slope(groups, groups.length - 2) * (location - last.location);
  }
  const above = groups.findIndex((group) => group.location >= location);
  if (groups[above].location === location) {
    return groups[above].first;
  }
  const below = groups[above - 1];
  return below.last + slope(groups, above - 1) * (location - below.location);
}

/** Kilometres per metre between group `index` and the next one, along the line they share. */
function slope(groups: readonly AnchorGroup[], index: number): number {
  const from = groups[index];
  const to = groups[index + 1];
  return (to.first - from.last) / (to.location - from.location);
}
