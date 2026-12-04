import type { JourneyPosition, JourneySegmentProfileReference } from './journey-points';
import {
  boundaryMove,
  boundaryRange,
  clampBoundaryCards,
  isRemovable,
  removalMove,
  removalTarget,
} from './segment-boundary';

function resolved(
  segmentIndex: number,
  fields: { inserted?: boolean; length?: number } = {},
): JourneySegmentProfileReference {
  return {
    segmentIndex,
    segmentProfileId: `SP_${segmentIndex}`,
    resolved: true,
    inserted: fields.inserted ?? false,
    length: 'length' in fields ? fields.length : 1000,
  };
}

function unresolved(segmentIndex: number): JourneySegmentProfileReference {
  return { segmentIndex, segmentProfileId: `SP_${segmentIndex}`, resolved: false };
}

function point(segmentIndex: number, location: number): JourneyPosition {
  return { segmentIndex, location, documentOrder: 0 };
}

describe('boundaryRange', () => {
  const references = [resolved(0), resolved(1), unresolved(2)];
  const points = [point(0, 100), point(0, 200), point(1, 300)];

  it('counts the cards of the two SegmentProfiles that the Segment boundary separates', () => {
    const range = boundaryRange(references, points, 1);
    expect(range?.above.segmentIndex).toBe(0);
    expect(range?.below.segmentIndex).toBe(1);
    expect([range?.aboveCards, range?.belowCards]).toEqual([2, 1]);
  });

  it('gives nothing for the first Segment boundary', () => {
    expect(boundaryRange(references, points, 0)).toBeUndefined();
  });

  it('gives nothing next to an Unresolved SegmentProfileReference', () => {
    expect(boundaryRange(references, points, 2)).toBeUndefined();
  });
});

describe('clampBoundaryCards', () => {
  const range = boundaryRange(
    [resolved(0), resolved(1)],
    [point(0, 1), point(0, 2), point(1, 3)],
    1,
  )!;

  it.each([
    [-5, -2],
    [-1, -1],
    [0, 0],
    [1, 1],
    [4, 1],
  ])('clamps %d cards to %d', (cards, clamped) => {
    expect(clampBoundaryCards(cards, range)).toBe(clamped);
  });
});

describe('boundaryMove', () => {
  const references = [resolved(0, { length: 1000 }), resolved(1, { length: 500 })];
  const points = [point(0, 100), point(0, 200), point(1, 300), point(1, 400)];

  it('moves the first JourneyPoints below the Segment boundary to the SegmentProfile above', () => {
    const move = boundaryMove(references, points, 1, 1);
    expect(move?.moving).toEqual([points[2]]);
    expect(move?.target.segmentIndex).toBe(0);
    expect([move?.start, move?.end]).toEqual([200, 1000]);
  });

  it('moves the last JourneyPoints above the Segment boundary to the SegmentProfile below', () => {
    const move = boundaryMove(references, points, 1, -2);
    expect(move?.moving).toEqual([points[0], points[1]]);
    expect(move?.target.segmentIndex).toBe(1);
    expect([move?.start, move?.end]).toEqual([0, 300]);
  });

  it('moves at most every card of a SegmentProfile', () => {
    expect(boundaryMove(references, points, 1, 9)?.moving).toEqual([points[2], points[3]]);
  });

  it('ends at the SP_Length when the SegmentProfile of the target has no more cards', () => {
    const empty = [resolved(0, { length: 1000 }), resolved(1, { length: 500 })];
    expect(boundaryMove(empty, [point(1, 300)], 1, -1)).toBeUndefined();
    expect(boundaryMove(empty, [point(0, 300)], 1, -1)?.end).toBe(500);
  });

  it('moves nothing for no cards or a SegmentProfile without JourneyPoints to give', () => {
    expect(boundaryMove(references, points, 1, 0)).toBeUndefined();
    expect(boundaryMove(references, [point(0, 100)], 1, 1)).toBeUndefined();
  });

  it('moves nothing into a SegmentProfile without a valid SP_Length', () => {
    const noLength = [resolved(0, { length: undefined }), resolved(1)];
    expect(boundaryMove(noLength, points, 1, 1)).toBeUndefined();
    expect(boundaryMove(noLength, points, 1, -1)).toBeDefined();
  });

  it('moves nothing across the first Segment boundary or next to an Unresolved SegmentProfileReference', () => {
    expect(boundaryMove(references, points, 0, 1)).toBeUndefined();
    expect(boundaryMove([resolved(0), unresolved(1)], points, 1, 1)).toBeUndefined();
  });
});

describe('removalTarget', () => {
  const references = [resolved(0), resolved(1), unresolved(2)];

  it('is the SegmentProfile above', () => {
    expect(removalTarget(references, 1)?.segmentIndex).toBe(0);
  });

  it('is the SegmentProfile below for the first one', () => {
    expect(removalTarget(references, 0)?.segmentIndex).toBe(1);
  });

  it('gives nothing when the Journey has no neighbour', () => {
    expect(removalTarget([resolved(0)], 0)).toBeUndefined();
  });
});

describe('removalMove', () => {
  it('moves the cards down across its own Segment boundary to the SegmentProfile above', () => {
    expect(removalMove(2, 3)).toEqual({ segmentIndex: 2, cards: 3 });
  });

  it('moves the cards of the first SegmentProfile up across the next Segment boundary', () => {
    expect(removalMove(0, 3)).toEqual({ segmentIndex: 1, cards: -3 });
  });
});

describe('isRemovable', () => {
  it('allows an inserted SegmentProfile without JourneyPoints', () => {
    const references = [resolved(0), resolved(1, { inserted: true })];
    expect(isRemovable(references, [point(0, 100)], 1)).toBe(true);
  });

  it('refuses a SegmentProfile that was uploaded', () => {
    expect(isRemovable([resolved(0), resolved(1)], [], 1)).toBe(false);
  });

  it('refuses an Unresolved SegmentProfileReference', () => {
    expect(isRemovable([resolved(0), unresolved(1)], [], 1)).toBe(false);
  });

  it('allows an inserted SegmentProfile with JourneyPoints when its target has a valid SP_Length', () => {
    const references = [resolved(0), resolved(1, { inserted: true })];
    expect(isRemovable(references, [point(1, 100)], 1)).toBe(true);
  });

  it('refuses an inserted SegmentProfile with JourneyPoints when its target is unresolved', () => {
    const references = [unresolved(0), resolved(1, { inserted: true })];
    expect(isRemovable(references, [point(1, 100)], 1)).toBe(false);
  });

  it('refuses an inserted SegmentProfile with JourneyPoints when its target has no valid SP_Length', () => {
    const references = [resolved(0, { length: undefined }), resolved(1, { inserted: true })];
    expect(isRemovable(references, [point(1, 100)], 1)).toBe(false);
  });

  it('refuses an inserted SegmentProfile with JourneyPoints when it is the only one', () => {
    expect(isRemovable([resolved(0, { inserted: true })], [point(0, 100)], 0)).toBe(false);
  });
});
