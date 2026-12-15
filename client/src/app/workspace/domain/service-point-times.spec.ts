import {
  canSetTime,
  formatRowTime,
  instantOf,
  parseTimeOfDay,
  readLocalTime,
  readStatedTime,
  timeDifference,
} from './service-point-times';

/** The tests fix the time zone, so that they pass on any machine. Zurich is UTC+1 in winter. */
const ZURICH = 'Europe/Zurich';

describe('readStatedTime', () => {
  it('reads a date and time with its instant', () => {
    expect(readStatedTime('2026-12-04T10:29:08Z')).toEqual({
      text: '2026-12-04T10:29:08Z',
      instant: Date.UTC(2026, 11, 4, 10, 29, 8),
    });
    expect(readStatedTime('2026-12-04T11:29:08+01:00').instant).toBe(
      Date.UTC(2026, 11, 4, 10, 29, 8),
    );
  });

  it('keeps text that is no date and time, without an instant', () => {
    expect(readStatedTime('at noon')).toEqual({ text: 'at noon' });
    expect(readStatedTime('2026-12-04')).toEqual({ text: '2026-12-04' });
  });
});

describe('formatRowTime', () => {
  it('shows the time of day in the time zone, cut off after the tens of the seconds', () => {
    expect(formatRowTime(readStatedTime('2026-12-04T10:29:08Z'), ZURICH)).toBe('11:29:0');
    expect(formatRowTime(readStatedTime('2026-12-04T10:29:59Z'), ZURICH)).toBe('11:29:5');
  });

  it('shows text that is no date and time as it is', () => {
    expect(formatRowTime(readStatedTime('tomorrow'), ZURICH)).toBe('tomorrow');
  });
});

describe('timeDifference', () => {
  function difference(time: string | undefined, planned: string | undefined) {
    return timeDifference(
      time === undefined ? undefined : readStatedTime(time),
      planned === undefined ? undefined : readStatedTime(planned),
    );
  }

  it('gives the signed difference from the planned time in minutes and seconds', () => {
    expect(difference('2026-12-04T10:30:09Z', '2026-12-04T10:30:00Z')).toBe('+0:09');
    expect(difference('2026-12-04T10:28:58Z', '2026-12-04T10:30:00Z')).toBe('−1:02');
    expect(difference('2026-12-04T11:45:00Z', '2026-12-04T10:30:00Z')).toBe('+75:00');
  });

  it('counts the exact seconds, although both times look alike in the Row', () => {
    expect(difference('2026-12-04T10:30:02Z', '2026-12-04T10:30:00Z')).toBe('+0:02');
  });

  it('gives nothing when the times are equal, one is missing or one is no date and time', () => {
    expect(difference('2026-12-04T10:30:00Z', '2026-12-04T11:30:00+01:00')).toBeUndefined();
    expect(difference('2026-12-04T10:30:00Z', undefined)).toBeUndefined();
    expect(difference(undefined, '2026-12-04T10:30:00Z')).toBeUndefined();
    expect(difference('soon', '2026-12-04T10:30:00Z')).toBeUndefined();
    expect(difference('2026-12-04T10:30:00.2Z', '2026-12-04T10:30:00Z')).toBeUndefined();
  });
});

describe('instantOf', () => {
  it('gives the instant of a date and time of day in the time zone', () => {
    expect(instantOf({ date: '2026-12-04', timeOfDay: '11:29:08' }, ZURICH)).toBe(
      Date.UTC(2026, 11, 4, 10, 29, 8),
    );
    expect(instantOf({ date: '2026-07-01', timeOfDay: '00:30:00' }, ZURICH)).toBe(
      Date.UTC(2026, 5, 30, 22, 30),
    );
  });

  it('gives back what readLocalTime read, also in the hour that occurs twice', () => {
    const local = readLocalTime(readStatedTime('2026-10-25T00:59:59Z'), ZURICH);

    expect(local).toEqual({ date: '2026-10-25', timeOfDay: '02:59:59' });
    expect(local && instantOf(local, ZURICH)).toBe(Date.UTC(2026, 9, 25, 0, 59, 59));
  });
});

describe('canSetTime', () => {
  it('allows a Planned departure time only beside a Departure time', () => {
    expect(canSetTime({}, 'plannedDeparture')).toBe(false);
    expect(
      canSetTime({ departure: readStatedTime('2026-12-04T10:00:00Z') }, 'plannedDeparture'),
    ).toBe(true);
  });

  it('allows the other three times on any Service Point', () => {
    expect(canSetTime({}, 'arrival')).toBe(true);
    expect(canSetTime({}, 'plannedArrival')).toBe(true);
    expect(canSetTime({}, 'departure')).toBe(true);
  });
});

describe('parseTimeOfDay', () => {
  it('reads hours, minutes and seconds', () => {
    expect(parseTimeOfDay('10:28:48')).toBe('10:28:48');
    expect(parseTimeOfDay(' 7:05:09 ')).toBe('07:05:09');
  });

  it('gives zero seconds to hours and minutes', () => {
    expect(parseTimeOfDay('10:28')).toBe('10:28:00');
  });

  it('refuses text that is no time of day', () => {
    for (const text of ['', '24:00', '10:60', '10:28:60', '1028', '10:2', 'ten', '10:28:48:00']) {
      expect(parseTimeOfDay(text)).toBeUndefined();
    }
  });
});
