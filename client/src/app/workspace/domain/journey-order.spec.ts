import {
  between,
  compareRowPositions,
  generateTimingPointId,
  nextPrimaryCode,
  placeDrop,
} from './journey-order';

const lengths = new Map([
  [0, 10000],
  [1, 8000],
]);

describe('compareRowPositions', () => {
  it('orders by segment, then location, then document order', () => {
    const rows = [
      { segmentIndex: 1, location: 0, documentOrder: 0 },
      { segmentIndex: 0, location: 250000, documentOrder: 0 },
      { segmentIndex: 0, location: 100, documentOrder: 3 },
      { segmentIndex: 0, location: 100, documentOrder: 1 },
    ];
    expect([...rows].sort(compareRowPositions)).toEqual([rows[3], rows[2], rows[1], rows[0]]);
  });
});

describe('placeDrop', () => {
  it('takes the midpoint between two rows of the same SegmentProfile', () => {
    expect(
      placeDrop({ segmentIndex: 0, location: 100 }, { segmentIndex: 0, location: 301 }, lengths),
    ).toEqual({
      segmentIndex: 0,
      location: 201,
    });
  });

  it('joins the SegmentProfile of the row above when the row below is in the next one', () => {
    expect(
      placeDrop({ segmentIndex: 0, location: 9000 }, { segmentIndex: 1, location: 50 }, lengths),
    ).toEqual({
      segmentIndex: 0,
      location: 9500,
    });
  });

  it('joins the SegmentProfile of the first row when dropped above it', () => {
    expect(placeDrop(undefined, { segmentIndex: 0, location: 800 }, lengths)).toEqual({
      segmentIndex: 0,
      location: 400,
    });
  });

  it('uses the first SegmentProfile when there are no rows', () => {
    expect(placeDrop(undefined, undefined, lengths)).toEqual({ segmentIndex: 0, location: 5000 });
  });
});

describe('between', () => {
  it('keeps a fractional midpoint when no whole metre is free', () => {
    expect(between(100, 101)).toBe(100.5);
  });
});

describe('ids and codes', () => {
  it('generates a TP_ID with 20 random characters', () => {
    expect(generateTimingPointId(() => 0)).toBe(`TP_${'A'.repeat(20)}`);
  });

  it('picks the lowest unused five-digit primary code', () => {
    expect(nextPrimaryCode(new Set(['00001', '00002', '00004']))).toBe('00003');
  });
});
