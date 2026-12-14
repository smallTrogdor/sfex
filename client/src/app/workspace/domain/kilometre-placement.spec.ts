import { placeKilometres, type KilometreAnchor } from './kilometre-placement';

function anchor(location: number, kmRef: number): KilometreAnchor {
  return { location, kmRef };
}

describe('placeKilometres', () => {
  it('interpolates linearly between two anchors', () => {
    const anchors = [anchor(0, 10), anchor(1000, 11)];

    expect(placeKilometres(anchors, [250, 500])).toEqual([10.25, 10.5]);
  });

  it('follows a descending line', () => {
    const anchors = [anchor(0, 20), anchor(2000, 18)];

    expect(placeKilometres(anchors, [500])).toEqual([19.5]);
  });

  it('reads the anchors in any document order', () => {
    const anchors = [anchor(1000, 11), anchor(0, 10)];

    expect(placeKilometres(anchors, [500])).toEqual([10.5]);
  });

  it('uses the nearest two anchors between the others', () => {
    const anchors = [anchor(0, 10), anchor(1000, 11), anchor(2000, 14)];

    expect(placeKilometres(anchors, [1500])).toEqual([12.5]);
  });

  it('extrapolates beyond the last anchor from the last two', () => {
    const anchors = [anchor(0, 10), anchor(1000, 11), anchor(2000, 13)];

    expect(placeKilometres(anchors, [3000])).toEqual([15]);
  });

  it('extrapolates before the first anchor from the first two', () => {
    const anchors = [anchor(1000, 11), anchor(2000, 13)];

    expect(placeKilometres(anchors, [0])).toEqual([9]);
  });

  it('adds the distance in kilometres to a single anchor', () => {
    expect(placeKilometres([anchor(1000, 11)], [1500, 400])).toEqual([11.5, 10.4]);
  });

  it('gives nothing without an anchor', () => {
    expect(placeKilometres([], [100])).toEqual([undefined]);
  });

  it('gives the anchor value at the location of an anchor', () => {
    expect(placeKilometres([anchor(0, 10), anchor(1000, 11)], [1000])).toEqual([11]);
  });

  describe('where the line changes', () => {
    const anchors = [anchor(0, 10), anchor(1000, 11), anchor(1000, 30), anchor(2000, 31)];

    it('counts the first anchor below the location of the change', () => {
      expect(placeKilometres(anchors, [500])).toEqual([10.5]);
    });

    it('counts the last anchor above the location of the change', () => {
      expect(placeKilometres(anchors, [1500])).toEqual([30.5]);
    });

    it('extrapolates along the last line beyond the end', () => {
      expect(placeKilometres(anchors, [3000])).toEqual([32]);
    });

    it('adds the distance to the matching anchor when it is the only location', () => {
      const single = [anchor(1000, 11), anchor(1000, 30)];

      expect(placeKilometres(single, [1500, 500])).toEqual([30.5, 10.5]);
    });
  });

  it('rounds to 0.1 m, which is four decimals', () => {
    const anchors = [anchor(0, 10), anchor(3000, 11)];

    expect(placeKilometres(anchors, [1000])).toEqual([10.3333]);
  });

  it('does not depend on the order of the locations', () => {
    const anchors = [anchor(0, 10), anchor(1000, 11)];

    expect(placeKilometres(anchors, [900, 100])).toEqual([10.9, 10.1]);
  });
});
