// PROTOTYPE (prototype/xml-projection): ordering and drop rules of the Journey view.

import type { RowPosition } from './journey-rows';

/**
 * Orders rows by SegmentProfileReference, then by location, then by XML document order.
 * The three values are compared in turn, never merged into one number, so long
 * SegmentProfiles and fractional locations keep their order.
 */
export function compareRowPositions(a: RowPosition, b: RowPosition): number {
  return (
    a.segmentIndex - b.segmentIndex || a.location - b.location || a.documentOrder - b.documentOrder
  );
}

/** A row next to the drop point. */
export interface DropNeighbour {
  readonly segmentIndex: number;
  readonly location: number;
}

export interface DropTarget {
  readonly segmentIndex: number;
  readonly location: number;
}

/**
 * Chooses the SegmentProfile and location for a row dropped between two rows of the Journey view.
 * The row joins the SegmentProfile of the row above. Without a row above it joins the
 * SegmentProfile of the row below, and without any rows it joins the first SegmentProfile.
 *
 * @param segmentLengths SP_Length by segment index.
 */
export function placeDrop(
  above: DropNeighbour | undefined,
  below: DropNeighbour | undefined,
  segmentLengths: ReadonlyMap<number, number>,
): DropTarget | undefined {
  if (above) {
    const end =
      below && below.segmentIndex === above.segmentIndex
        ? below.location
        : (segmentLengths.get(above.segmentIndex) ?? above.location);
    return { segmentIndex: above.segmentIndex, location: between(above.location, end) };
  }
  if (below) {
    return { segmentIndex: below.segmentIndex, location: between(0, below.location) };
  }
  const first = [...segmentLengths.keys()].sort((a, b) => a - b)[0];
  if (first === undefined) {
    return undefined;
  }
  return { segmentIndex: first, location: between(0, segmentLengths.get(first) ?? 0) };
}

/**
 * The midpoint of two locations, rounded to a whole metre when a whole metre lies strictly
 * between them. Otherwise the exact midpoint, so that a drop never creates a tie.
 */
export function between(start: number, end: number): number {
  const midpoint = (start + end) / 2;
  const rounded = Math.round(midpoint);
  return rounded > start && rounded < end ? rounded : midpoint;
}

const ID_CHARACTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const RANDOM_ID_LENGTH = 20;

/** @param random returns a number in [0, 1), like Math.random. */
export function generateTimingPointId(random: () => number): string {
  return `TP_${randomCharacters(random)}`;
}

/** @param random returns a number in [0, 1), like Math.random. */
export function generateSignalId(random: () => number): string {
  return `SIG_${randomCharacters(random)}`;
}

/** The lowest five-digit primary location code that no TAF_TAP_Location in the journey uses. */
export function nextPrimaryCode(used: ReadonlySet<string>): string {
  for (let code = 1; code < 100000; code++) {
    const candidate = String(code).padStart(5, '0');
    if (!used.has(candidate)) {
      return candidate;
    }
  }
  throw new Error('All five-digit primary location codes are used.');
}

function randomCharacters(random: () => number): string {
  let id = '';
  for (let i = 0; i < RANDOM_ID_LENGTH; i++) {
    id += ID_CHARACTERS[Math.floor(random() * ID_CHARACTERS.length)];
  }
  return id;
}
