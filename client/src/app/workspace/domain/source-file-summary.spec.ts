import { needsAttention, type SourceFileSummary } from './source-file-summary';

describe('needsAttention', () => {
  const used: SourceFileSummary = { fileName: 'reply.xml', size: 1, status: 'used' };

  it('ignores a used file with a compatible SFERA version', () => {
    expect(needsAttention({ ...used, sferaVersion: '4.10' })).toBe(false);
  });

  it('flags a used file with an incompatible SFERA version', () => {
    expect(needsAttention({ ...used, sferaVersion: '3.00' })).toBe(true);
  });
});
