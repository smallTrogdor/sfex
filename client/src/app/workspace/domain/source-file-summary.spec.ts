import { needsAttention, type SourceFileSummary } from './source-file-summary';

describe('needsAttention', () => {
  const inJourney: SourceFileSummary = {
    fileName: 'sp.xml',
    size: 1,
    root: 'SegmentProfile',
    status: 'inJourney',
    entered: [{ fileName: 'sp.xml', root: 'SegmentProfile' }],
    superseded: [],
    skippedJourneyFiles: [],
    dropped: [],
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
        ...inJourney,
        status: 'skipped',
        entered: [],
        skipReason: { kind: 'notWellFormed' },
      }),
    ).toBe(true);
  });

  it('flags a row with a Skipped Journey file', () => {
    expect(
      needsAttention({
        ...inJourney,
        skippedJourneyFiles: [{ fileName: 'jp.xml', root: 'JourneyProfile', status: 'Invalid' }],
      }),
    ).toBe(true);
  });

  it('ignores a replacement, also of a file with edits, and dropped content', () => {
    expect(
      needsAttention({
        ...inJourney,
        entered: [
          {
            fileName: 'sp.xml',
            root: 'SegmentProfile',
            replaced: { fileName: 'old.xml', edited: true },
          },
        ],
        superseded: [{ fileName: 'a.xml', root: 'SegmentProfile', by: 'sp.xml' }],
        dropped: ['PositionSpeed'],
      }),
    ).toBe(false);
  });
});
