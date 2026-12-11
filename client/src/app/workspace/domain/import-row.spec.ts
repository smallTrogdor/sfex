import { needsAttention, type ImportRow } from './import-row';

describe('needsAttention', () => {
  const inJourney: ImportRow = {
    fileName: 'sp.xml',
    root: 'SegmentProfile',
    sourceFile: 'sp.xml',
    size: 1,
    status: 'inJourney',
    diagnostics: { errors: 0, warnings: 0 },
  };

  it('ignores a Journey file without diagnostics and with a compatible SFERA version', () => {
    expect(needsAttention({ ...inJourney, sferaVersion: '4.10' })).toBe(false);
  });

  it('flags a row with an incompatible SFERA version', () => {
    expect(needsAttention({ ...inJourney, sferaVersion: '3.00' })).toBe(true);
  });

  it('flags a Journey file with an error or a warning from lint', () => {
    expect(needsAttention({ ...inJourney, diagnostics: { errors: 1, warnings: 0 } })).toBe(true);
    expect(needsAttention({ ...inJourney, diagnostics: { errors: 0, warnings: 1 } })).toBe(true);
  });

  it('flags a Skipped source file', () => {
    expect(
      needsAttention({
        sourceFile: 'x',
        status: 'skipped',
        skipReason: { kind: 'notWellFormed' },
      }),
    ).toBe(true);
  });

  it('flags a Skipped Journey file', () => {
    expect(
      needsAttention({
        ...inJourney,
        status: 'outOfJourney',
        diagnostics: undefined,
        skippedStatus: 'Invalid',
      }),
    ).toBe(true);
  });

  it('ignores a replacement, also of a file with edits, and dropped content', () => {
    expect(
      needsAttention({
        ...inJourney,
        replaced: { fileName: 'old.xml', edited: true },
        dropped: ['PositionSpeed'],
      }),
    ).toBe(false);
    expect(needsAttention({ ...inJourney, status: 'outOfJourney', replacedBy: 'b.xml' })).toBe(
      false,
    );
  });
});
