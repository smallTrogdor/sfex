import { isSegmentProfileLength } from './segment-profile';

describe('isSegmentProfileLength', () => {
  it.each([1, 250000])('accepts %d m', (length) => {
    expect(isSegmentProfileLength(length)).toBe(true);
  });

  it.each([0, -5, 1.5, NaN, Infinity])('refuses %d', (length) => {
    expect(isSegmentProfileLength(length)).toBe(false);
  });
});
