import { redistribute } from './journey-redistribution';

describe('redistribute', () => {
  describe('adding a JourneyPoint', () => {
    it('gives a JourneyPoint between two others at distinct locations their midpoint, rounded to 0.1 m', () => {
      expect(redistribute([100, 300.1], 1000, 0, { kind: 'add', index: 1 })).toEqual({
        locations: [100, 200.1, 300.1],
        length: 1000,
      });
    });

    it('gives a JourneyPoint below the last one the midpoint to SP_Length while room remains', () => {
      expect(redistribute([0, 6000], 8000, 0, { kind: 'add', index: 2 })).toEqual({
        locations: [0, 6000, 7000],
        length: 8000,
      });
    });

    it('puts a JourneyPoint below a last one at SP_Length the mean distance further, and SP_Length there', () => {
      expect(redistribute([0, 500, 1000], 1000, 0, { kind: 'add', index: 3 })).toEqual({
        locations: [0, 500, 1000, 1500],
        length: 1500,
      });
    });

    it('grows SP_Length when less than 0.2 m remain below it', () => {
      expect(redistribute([0, 999.9], 1000, 0, { kind: 'add', index: 2 })).toEqual({
        locations: [0, 999.9, 1999.8],
        length: 1999.8,
      });
    });

    it('uses 500 m as the mean distance with fewer than two JourneyPoints', () => {
      expect(redistribute([1000], 1000, 0, { kind: 'add', index: 1 })).toEqual({
        locations: [1000, 1500],
        length: 1500,
      });
    });

    it('puts the first JourneyPoint of an empty SegmentProfile in its middle', () => {
      expect(redistribute([], 1000, 0, { kind: 'add', index: 0 })).toEqual({
        locations: [500],
        length: 1000,
      });
    });

    it('puts a JourneyPoint added above a first one at 0 at 0, and moves the former first one half the way to the next', () => {
      expect(redistribute([0, 1000, 2000], 3000, 0, { kind: 'add', index: 0 })).toEqual({
        locations: [0, 500, 1000, 2000],
        length: 3000,
      });
    });

    it('spreads a tied group at 0 and the new one evenly from 0 to the next JourneyPoint', () => {
      expect(redistribute([0, 0, 9970], 10160, 0, { kind: 'add', index: 0 })).toEqual({
        locations: [0, 3323.3, 6646.7, 9970],
        length: 10160,
      });
    });

    it('separates a tie by moving the new one and the tied JourneyPoint below it, evenly to the next', () => {
      expect(redistribute([0, 500, 500, 1000], 2000, 0, { kind: 'add', index: 2 })).toEqual({
        locations: [0, 500, 666.7, 833.3, 1000],
        length: 2000,
      });
    });

    it('lets a run of several JourneyPoints occupy the SP_Length end', () => {
      expect(redistribute([0, 900, 900], 1000, 0, { kind: 'add', index: 2 })).toEqual({
        locations: [0, 900, 950, 1000],
        length: 1000,
      });
    });

    it('grows the run above the change when the run below it does not fit without growing SP_Length', () => {
      expect(redistribute([0, 500, 1000, 1000], 1000, 0, { kind: 'add', index: 3 })).toEqual({
        locations: [0, 500, 666.7, 833.3, 1000],
        length: 1000,
      });
    });

    it('prefers growing SP_Length over moving one more JourneyPoint', () => {
      expect(redistribute([0, 1000, 1000, 1000], 1000, 0, { kind: 'add', index: 3 })).toEqual({
        locations: [0, 1000, 1000, 1333.3, 1666.6],
        length: 1666.6,
      });
    });

    it('first raises SP_Length to the floor', () => {
      expect(redistribute([0, 6000], 5000, 10160, { kind: 'add', index: 2 })).toEqual({
        locations: [0, 6000, 8080],
        length: 10160,
      });
    });

    it('takes the floor as SP_Length when the file has none', () => {
      expect(redistribute([500], NaN, 500, { kind: 'add', index: 1 })).toEqual({
        locations: [500, 1000],
        length: 1000,
      });
    });
  });

  describe('removing a JourneyPoint', () => {
    it('changes no location for a removal in the middle', () => {
      expect(redistribute([0, 500, 1000], 1000, 0, { kind: 'remove', index: 1 })).toEqual({
        locations: [0, 1000],
        length: 1000,
      });
    });

    it('shrinks SP_Length to the new last location plus the end gap when the last one leaves', () => {
      expect(redistribute([0, 500, 900], 1000, 0, { kind: 'remove', index: 2 })).toEqual({
        locations: [0, 500],
        length: 600,
      });
    });

    it('never shrinks SP_Length below the floor', () => {
      expect(redistribute([0, 500, 900], 1000, 800, { kind: 'remove', index: 2 })).toEqual({
        locations: [0, 500],
        length: 800,
      });
    });

    it('keeps the SP_Length of an emptied SegmentProfile', () => {
      expect(redistribute([500], 1000, 0, { kind: 'remove', index: 0 })).toEqual({
        locations: [],
        length: 1000,
      });
    });

    it('raises SP_Length to the floor on a removal too', () => {
      expect(redistribute([0, 500, 1000], 1000, 1200, { kind: 'remove', index: 1 })).toEqual({
        locations: [0, 1000],
        length: 1200,
      });
    });
  });
});
