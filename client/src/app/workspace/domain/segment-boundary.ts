import type { JourneyPosition, JourneySegmentProfileReference } from './journey-points';
import { spreadEvenly } from './journey-spread';

/** The two SegmentProfileReferences a Segment boundary separates, and how many cards each has. */
export interface BoundaryRange {
  readonly above: JourneySegmentProfileReference;
  readonly below: JourneySegmentProfileReference;
  readonly aboveCards: number;
  readonly belowCards: number;
}

/** The JourneyPoints a Segment boundary drag takes, and where they land. */
export interface BoundaryMove<T extends Pick<JourneyPosition, 'segmentIndex'>> {
  /** The JourneyPoints that change SegmentProfile, in journey order. */
  readonly moving: readonly T[];
  /** The SegmentProfileReference they move to. */
  readonly target: JourneySegmentProfileReference;
  /** The moving JourneyPoints spread evenly strictly between `start` and `end` in the target. */
  readonly start: number;
  readonly end: number;
}

/** Where the cards of a SegmentProfile that is removed go: across which Segment boundary. */
export interface RemovalMove {
  readonly segmentIndex: number;
  readonly cards: number;
}

type Positioned = Pick<JourneyPosition, 'segmentIndex' | 'location'>;

/**
 * The SegmentProfileReferences that the Segment boundary above SegmentProfileReference
 * `segmentIndex` separates. Undefined for the first Segment boundary and for one next to an
 * Unresolved SegmentProfileReference, which the user cannot move.
 */
export function boundaryRange(
  references: readonly JourneySegmentProfileReference[],
  points: readonly Pick<JourneyPosition, 'segmentIndex'>[],
  segmentIndex: number,
): BoundaryRange | undefined {
  const above = references.find((candidate) => candidate.segmentIndex === segmentIndex - 1);
  const below = references.find((candidate) => candidate.segmentIndex === segmentIndex);
  if (!above?.resolved || !below?.resolved) {
    return undefined;
  }
  return {
    above,
    below,
    aboveCards: countCards(points, above.segmentIndex),
    belowCards: countCards(points, below.segmentIndex),
  };
}

/** A drag moves a Segment boundary at most past every card of its two SegmentProfiles. */
export function clampBoundaryCards(cards: number, range: BoundaryRange): number {
  return Math.min(range.belowCards, Math.max(-range.aboveCards, cards));
}

/**
 * What dragging the Segment boundary above SegmentProfileReference `segmentIndex` past `cards`
 * cards takes. A negative count takes the last JourneyPoints of the SegmentProfile above to the
 * one below, a positive count the first JourneyPoints of the one below to the one above. Undefined
 * when nothing moves: no cards, no JourneyPoints to take, a Segment boundary the user cannot move,
 * or a target SegmentProfile without a valid `SP_Length`.
 */
export function boundaryMove<T extends Positioned>(
  references: readonly JourneySegmentProfileReference[],
  points: readonly T[],
  segmentIndex: number,
  cards: number,
): BoundaryMove<T> | undefined {
  const range = boundaryRange(references, points, segmentIndex);
  if (!range || cards === 0) {
    return undefined;
  }
  const inAbove = points.filter((point) => point.segmentIndex === range.above.segmentIndex);
  const inBelow = points.filter((point) => point.segmentIndex === range.below.segmentIndex);
  const up = cards < 0;
  const moving = up ? inAbove.slice(Math.max(inAbove.length + cards, 0)) : inBelow.slice(0, cards);
  const target = up ? range.below : range.above;
  const length = target.resolved ? target.length : undefined;
  if (length === undefined || moving.length === 0) {
    return undefined;
  }
  return {
    moving,
    target,
    start: up ? 0 : (inAbove.at(-1)?.location ?? 0),
    end: up ? (inBelow[0]?.location ?? length) : length,
  };
}

/** The locations of a move's JourneyPoints in their target, in the order of `moving`. */
export function boundaryMoveLocations(move: BoundaryMove<Positioned>): number[] {
  return spreadEvenly(move.moving.length, move.start, move.end);
}

/** The SegmentProfileReference above, or the one below when it is the first. */
export function removalTarget(
  references: readonly JourneySegmentProfileReference[],
  segmentIndex: number,
): JourneySegmentProfileReference | undefined {
  const index = segmentIndex > 0 ? segmentIndex - 1 : 1;
  return references.find((candidate) => candidate.segmentIndex === index);
}

/** The Segment boundary drag that takes `cards` JourneyPoints of a removed SegmentProfile to its target. */
export function removalMove(segmentIndex: number, cards: number): RemovalMove {
  return segmentIndex > 0 ? { segmentIndex, cards } : { segmentIndex: 1, cards: -cards };
}

/**
 * Whether the user can remove SegmentProfileReference `segmentIndex`: it is resolved and was
 * inserted since the last upload, and its JourneyPoints, if any, can move to the target
 * SegmentProfile, which is resolved and has a valid `SP_Length`.
 */
export function isRemovable(
  references: readonly JourneySegmentProfileReference[],
  points: readonly Pick<JourneyPosition, 'segmentIndex'>[],
  segmentIndex: number,
): boolean {
  const reference = references.find((candidate) => candidate.segmentIndex === segmentIndex);
  if (!reference?.resolved || !reference.inserted) {
    return false;
  }
  if (countCards(points, segmentIndex) === 0) {
    return true;
  }
  const target = removalTarget(references, segmentIndex);
  return !!target?.resolved && target.length !== undefined;
}

function countCards(
  points: readonly Pick<JourneyPosition, 'segmentIndex'>[],
  segmentIndex: number,
): number {
  return points.filter((point) => point.segmentIndex === segmentIndex).length;
}
