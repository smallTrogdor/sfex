import { isCompatibleSferaVersion } from './sfera-version';

describe('isCompatibleSferaVersion', () => {
  it.each(['4.00', '4.10', '4.0'])('accepts %s, whose major number is 4', (version) => {
    expect(isCompatibleSferaVersion(version)).toBe(true);
  });

  it.each(['3.00', '5.00', '40.00', '4', '', 'four'])('rejects %j', (version) => {
    expect(isCompatibleSferaVersion(version)).toBe(false);
  });
});
