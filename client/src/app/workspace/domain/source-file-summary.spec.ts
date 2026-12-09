import { needsAttention, type SourceFileSummary } from './source-file-summary';

describe('needsAttention', () => {
  const inJourney: SourceFileSummary = {
    fileName: 'sp.xml',
    size: 1,
    status: 'inJourney',
    diagnostics: { errors: 0, warnings: 0 },
  };

  it('ignores a file in the Journey without diagnostics and with a compatible SFERA version', () => {
    expect(needsAttention({ ...inJourney, sferaVersion: '4.10' })).toBe(false);
  });

  it('flags a file with an incompatible SFERA version', () => {
    expect(needsAttention({ ...inJourney, sferaVersion: '3.00' })).toBe(true);
  });

  it('flags a file with an error or a warning from lint', () => {
    expect(needsAttention({ ...inJourney, diagnostics: { errors: 1, warnings: 0 } })).toBe(true);
    expect(needsAttention({ ...inJourney, diagnostics: { errors: 0, warnings: 1 } })).toBe(true);
  });

  it('flags a Skipped source file', () => {
    expect(
      needsAttention({
        fileName: 'x',
        size: 1,
        status: 'skipped',
        reason: { kind: 'notWellFormed' },
      }),
    ).toBe(true);
  });

  it('ignores a replaced file', () => {
    expect(
      needsAttention({
        fileName: 'jp.xml',
        size: 1,
        status: 'replaced',
        reason: { kind: 'replaced', by: 'jp-2.xml' },
      }),
    ).toBe(false);
  });
});
