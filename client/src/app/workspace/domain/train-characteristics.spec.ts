import {
  formatDuration,
  parseDuration,
  parseTrainCharacteristicsValue,
  trainCharacteristicsRanges,
  xsdDuration,
  type TrainCharacteristics,
  type TrainCharacteristicsRef,
} from './train-characteristics';

describe('durations', () => {
  it.each([
    ['45', 'PT45S', '45 s'],
    ['45 s', 'PT45S', '45 s'],
    ['0,8 s', 'PT0.8S', '0.8 s'],
    ['2 min 30 s', 'PT2M30S', '2 min 30 s'],
    ['1 h 15 min', 'PT1H15M', '1 h 15 min'],
    ['1.5 h', 'PT1H30M', '1 h 30 min'],
    ['1:30:00', 'PT1H30M', '1 h 30 min'],
    ['1:30', 'PT1M30S', '1 min 30 s'],
    ['2h', 'PT2H', '2 h'],
    ['1 std 5 sek', 'PT1H5S', '1 h 5 s'],
    ['0', 'PT0S', '0 s'],
  ])('stores %s as %s and shows it as %s', (typed, stored, shown) => {
    const seconds = parseDuration(typed);
    expect(seconds).toBeDefined();
    expect(xsdDuration(seconds ?? NaN)).toBe(stored);
    expect(formatDuration(stored)).toBe(shown);
  });

  it.each(['abc', '1 h x', 'h', '1:75', '1 hour', ''])('refuses %j', (typed) => {
    expect(parseDuration(typed)).toBeUndefined();
  });

  it('shows a duration with days or months as it is in the file', () => {
    expect(formatDuration('P1DT2H')).toBe('P1DT2H');
    expect(formatDuration('PT90M')).toBe('1 h 30 min');
  });
});

describe('parseTrainCharacteristicsValue', () => {
  const unsignedShort = { kind: 'integer', max: 65535 } as const;
  const percentage = { kind: 'decimal', min: 0, max: 500 } as const;

  it('takes an empty input as an empty value, which removes the attribute', () => {
    expect(parseTrainCharacteristicsValue(unsignedShort, '  ')).toEqual({ ok: true, value: '' });
  });

  it('takes a whole number up to the maximum of its type', () => {
    expect(parseTrainCharacteristicsValue(unsignedShort, '65535')).toEqual({
      ok: true,
      value: '65535',
    });
    expect(parseTrainCharacteristicsValue(unsignedShort, '65536')).toEqual({
      ok: false,
      refusal: { reason: 'range', min: 0, max: 65535 },
    });
    expect(parseTrainCharacteristicsValue({ kind: 'integer', max: 255 }, '256')).toEqual({
      ok: false,
      refusal: { reason: 'range', min: 0, max: 255 },
    });
  });

  it('refuses a whole number with a sign, a fraction or letters', () => {
    for (const input of ['-1', '1.5', '12a']) {
      expect(parseTrainCharacteristicsValue(unsignedShort, input)).toEqual({
        ok: false,
        refusal: { reason: 'integer' },
      });
    }
  });

  it('takes a decimal with a comma or a point, within its range', () => {
    expect(parseTrainCharacteristicsValue(percentage, '150,5')).toEqual({
      ok: true,
      value: '150.5',
    });
    expect(parseTrainCharacteristicsValue(percentage, '0')).toEqual({ ok: true, value: '0' });
    expect(parseTrainCharacteristicsValue(percentage, '500.1')).toEqual({
      ok: false,
      refusal: { reason: 'range', min: 0, max: 500 },
    });
    expect(parseTrainCharacteristicsValue(percentage, '-1')).toEqual({
      ok: false,
      refusal: { reason: 'range', min: 0, max: 500 },
    });
  });

  it('takes an exponent in a double but not in a decimal', () => {
    expect(parseTrainCharacteristicsValue({ kind: 'double' }, '1.2e3')).toEqual({
      ok: true,
      value: '1.2e3',
    });
    expect(parseTrainCharacteristicsValue({ kind: 'decimal' }, '1.2e3')).toEqual({
      ok: false,
      refusal: { reason: 'number' },
    });
    expect(parseTrainCharacteristicsValue({ kind: 'double' }, '0x10')).toEqual({
      ok: false,
      refusal: { reason: 'number' },
    });
  });

  it('limits a text to its length', () => {
    const category = { kind: 'text', maxLength: 10 } as const;
    expect(parseTrainCharacteristicsValue(category, 'R')).toEqual({ ok: true, value: 'R' });
    expect(parseTrainCharacteristicsValue(category, '12345678901')).toEqual({
      ok: false,
      refusal: { reason: 'length', max: 10 },
    });
  });

  it('stores a duration as an XSD duration and refuses anything else', () => {
    expect(parseTrainCharacteristicsValue({ kind: 'duration' }, '2 min 30 s')).toEqual({
      ok: true,
      value: 'PT2M30S',
    });
    expect(parseTrainCharacteristicsValue({ kind: 'duration' }, 'soon')).toEqual({
      ok: false,
      refusal: { reason: 'duration' },
    });
  });

  it('takes only a value of a choice', () => {
    const choice = { kind: 'choice', options: ['A', 'B1'] } as const;
    expect(parseTrainCharacteristicsValue(choice, 'B1')).toEqual({ ok: true, value: 'B1' });
    expect(parseTrainCharacteristicsValue(choice, 'Z')).toEqual({
      ok: false,
      refusal: { reason: 'choice' },
    });
  });
});

describe('trainCharacteristicsRanges', () => {
  const a: TrainCharacteristicsRef = {
    id: 'TC_A',
    versionMajor: '1',
    versionMinor: '0',
    ruId: '1',
  };
  const b: TrainCharacteristicsRef = { id: 'TC_B', versionMajor: '2', ruId: '1' };
  const file = (id: string, versionMajor: string, versionMinor?: string): TrainCharacteristics => ({
    fileName: `${id}.xml`,
    id,
    versionMajor,
    ...(versionMinor === undefined ? {} : { versionMinor }),
    ruId: '1',
    features: {},
  });

  it('makes one range of repeated refs to the same TrainCharacteristics', () => {
    expect(trainCharacteristicsRanges([a, a, a], [file('TC_A', '1', '0')])).toEqual([
      { kind: 'referenced', start: 0, end: 3, ref: a, fileName: 'TC_A.xml' },
    ]);
  });

  it('ends a range where a ref to another TrainCharacteristics starts', () => {
    expect(trainCharacteristicsRanges([a, undefined, b, a], [])).toEqual([
      { kind: 'referenced', start: 0, end: 2, ref: a },
      { kind: 'referenced', start: 2, end: 3, ref: b },
      { kind: 'referenced', start: 3, end: 4, ref: a },
    ]);
  });

  it('puts the SegmentProfileReferences before the first ref in an uncovered range', () => {
    expect(trainCharacteristicsRanges([undefined, undefined, a], [])).toEqual([
      { kind: 'uncovered', start: 0, end: 2 },
      { kind: 'referenced', start: 2, end: 3, ref: a },
    ]);
    expect(trainCharacteristicsRanges([undefined, undefined], [])).toEqual([
      { kind: 'uncovered', start: 0, end: 2 },
    ]);
  });

  it('resolves a ref by TC_ID and version, a missing minor version of a file counting as 0', () => {
    expect(trainCharacteristicsRanges([a], [file('TC_A', '1')])[0]).toMatchObject({
      fileName: 'TC_A.xml',
    });
    expect(trainCharacteristicsRanges([a], [file('TC_A', '1', '1')])[0]).not.toHaveProperty(
      'fileName',
    );
    expect(trainCharacteristicsRanges([a], [file('TC_A', '2', '0')])[0]).not.toHaveProperty(
      'fileName',
    );
  });

  it('resolves a ref without a minor version to any minor version of the file', () => {
    expect(trainCharacteristicsRanges([b], [file('TC_B', '02', '7')])[0]).toMatchObject({
      fileName: 'TC_B.xml',
    });
  });
});
