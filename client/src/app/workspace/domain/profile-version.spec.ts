import { sameVersion } from './profile-version';

describe('sameVersion', () => {
  it.each([
    ['1', '1', true],
    ['01', '1', true],
    ['007', '7', true],
    ['0', '00', true],
    ['1', '2', false],
    [undefined, undefined, true],
    [undefined, '0', false],
    ['0', null, false],
    ['a', 'a', true],
    [' 1', '1', false],
    ['1.0', '1', false],
  ])('%j and %j are the same version: %s', (a, b, same) => {
    expect(sameVersion(a, b)).toBe(same);
  });
});
