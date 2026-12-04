import {
  generateSegmentProfileId,
  generateSignalId,
  generateTimingPointId,
  nextPrimaryLocationCode,
} from './journey-add';

function sequence(...values: number[]): () => number {
  let index = 0;
  return () => values[index++ % values.length];
}

describe('generateTimingPointId', () => {
  it('is TP_ followed by 20 letters and digits', () => {
    expect(generateTimingPointId(sequence(0, 0.5, 0.999))).toBe('TP_Af9Af9Af9Af9Af9Af9Af');
  });
});

describe('generateSegmentProfileId', () => {
  it('is SP_ followed by 20 letters and digits', () => {
    expect(generateSegmentProfileId(sequence(0, 0.5, 0.999))).toBe('SP_Af9Af9Af9Af9Af9Af9Af');
  });
});

describe('generateSignalId', () => {
  it('is SIG_ followed by 20 letters and digits', () => {
    expect(generateSignalId(sequence(0.42))).toBe('SIG_aaaaaaaaaaaaaaaaaaaa');
  });
});

describe('nextPrimaryLocationCode', () => {
  it('is the lowest five-digit code that is not used', () => {
    expect(nextPrimaryLocationCode(new Set(['00001', '00002', '00004', '00099']))).toBe('00003');
  });

  it('starts at 00001', () => {
    expect(nextPrimaryLocationCode(new Set())).toBe('00001');
  });
});
