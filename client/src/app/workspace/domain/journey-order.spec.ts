import { compareJourneyOrder } from './journey-order';

describe('compareJourneyOrder', () => {
  it('orders by segment index first', () => {
    const later = { segmentIndex: 1, location: 0, documentOrder: 0 };
    const earlier = { segmentIndex: 0, location: 500, documentOrder: 4 };
    expect([later, earlier].sort(compareJourneyOrder)).toEqual([earlier, later]);
  });

  it('orders by location within a segment', () => {
    const far = { segmentIndex: 0, location: 900, documentOrder: 0 };
    const near = { segmentIndex: 0, location: 100, documentOrder: 1 };
    expect([far, near].sort(compareJourneyOrder)).toEqual([near, far]);
  });

  it('keeps document order for JourneyPoints at the same location', () => {
    const second = { segmentIndex: 0, location: 100, documentOrder: 3 };
    const first = { segmentIndex: 0, location: 100, documentOrder: 1 };
    expect([second, first].sort(compareJourneyOrder)).toEqual([first, second]);
  });

  it('keeps a JourneyPoint beyond 100 km before every JourneyPoint of the next segment', () => {
    const longSegmentEnd = { segmentIndex: 0, location: 240000, documentOrder: 0 };
    const nextSegmentStart = { segmentIndex: 1, location: 500, documentOrder: 0 };
    expect([nextSegmentStart, longSegmentEnd].sort(compareJourneyOrder)).toEqual([
      longSegmentEnd,
      nextSegmentStart,
    ]);
  });
});
