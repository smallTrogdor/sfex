import { placeDrop } from './journey-drop';

const lengths = new Map([
  [0, 10000],
  [2, 8000],
]);

describe('placeDrop', () => {
  it('takes the midpoint of the JourneyPoints above and below in the same SegmentProfile', () => {
    expect(
      placeDrop({ segmentIndex: 0, location: 100 }, { segmentIndex: 0, location: 301 }, lengths),
    ).toEqual({ segmentIndex: 0, location: 201 });
  });

  it('stays in the SegmentProfile above when the JourneyPoint below starts the next one', () => {
    expect(
      placeDrop({ segmentIndex: 0, location: 9000 }, { segmentIndex: 2, location: 50 }, lengths),
    ).toEqual({ segmentIndex: 0, location: 9500 });
  });

  it('takes the midpoint to the end of the SegmentProfile below the last JourneyPoint', () => {
    expect(placeDrop({ segmentIndex: 2, location: 6000 }, undefined, lengths)).toEqual({
      segmentIndex: 2,
      location: 7000,
    });
  });

  it('joins the SegmentProfile of the first JourneyPoint when dropped above it', () => {
    expect(placeDrop(undefined, { segmentIndex: 2, location: 800 }, lengths)).toEqual({
      segmentIndex: 2,
      location: 400,
    });
  });

  it('takes the middle of the first SegmentProfile when the Journey has no JourneyPoints', () => {
    expect(placeDrop(undefined, undefined, lengths)).toEqual({ segmentIndex: 0, location: 5000 });
  });

  it('has no place when no SegmentProfile has a length', () => {
    expect(placeDrop(undefined, undefined, new Map())).toBeUndefined();
  });

  it('keeps the exact midpoint when no whole metre lies between the neighbours', () => {
    expect(
      placeDrop({ segmentIndex: 0, location: 100 }, { segmentIndex: 0, location: 101 }, lengths),
    ).toEqual({ segmentIndex: 0, location: 100.5 });
  });
});
