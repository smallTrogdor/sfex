import {
  countUploadEffects,
  hasIncompatibleSferaVersion,
  sortUploadPreview,
  type UploadEffect,
  type UploadPreviewRow,
} from './upload-preview';

function row(sourceFile: string, effect: UploadEffect): UploadPreviewRow {
  return { sourceIndex: 0, sourceFile, effect };
}

const ROWS = [
  row('new-1', 'new'),
  row('skipped-1', 'skipped'),
  row('replace', 'replace'),
  row('lost', 'lost'),
  row('new-2', 'new'),
  row('skipped-2', 'skipped'),
];

describe('sortUploadPreview', () => {
  it('puts lost edits first, then skipped files, replacements and new files, each in upload order', () => {
    expect(sortUploadPreview(ROWS).map((sorted) => sorted.sourceFile)).toEqual([
      'lost',
      'skipped-1',
      'skipped-2',
      'replace',
      'new-1',
      'new-2',
    ]);
  });
});

describe('countUploadEffects', () => {
  it('counts the rows of each effect', () => {
    expect(countUploadEffects(ROWS)).toEqual({ lost: 1, skipped: 2, replace: 1, new: 2 });
  });
});

describe('hasIncompatibleSferaVersion', () => {
  it('is true only for a stated version with another major number', () => {
    expect(hasIncompatibleSferaVersion({ sferaVersion: '3.00' })).toBe(true);
    expect(hasIncompatibleSferaVersion({ sferaVersion: '4.10' })).toBe(false);
    expect(hasIncompatibleSferaVersion({})).toBe(false);
  });
});
