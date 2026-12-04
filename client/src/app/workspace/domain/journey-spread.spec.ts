import { spreadEvenly } from './journey-spread';

describe('spreadEvenly', () => {
  it('puts one location in the middle of the range', () => {
    expect(spreadEvenly(1, 0, 1000)).toEqual([500]);
  });

  it('keeps the same distance between the range ends and the locations', () => {
    expect(spreadEvenly(3, 200, 1000)).toEqual([400, 600, 800]);
  });

  it('rounds each location to a whole metre', () => {
    expect(spreadEvenly(2, 0, 100)).toEqual([33, 67]);
  });

  it('keeps the order of the locations when the range is shorter than the count', () => {
    expect(spreadEvenly(3, 0, 2)).toEqual([1, 1, 2]);
  });

  it('gives nothing for no cards', () => {
    expect(spreadEvenly(0, 0, 1000)).toEqual([]);
  });
});
