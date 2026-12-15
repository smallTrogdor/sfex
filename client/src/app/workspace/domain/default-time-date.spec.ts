import { defaultTimeDate } from './default-time-date';
import type { JourneyPoint, ServicePoint } from './journey-points';
import type { ServicePointTimes, StatedTime } from './service-point-times';

/** The tests fix the time zone, so that they pass on any machine. Zurich is UTC+1 in winter. */
const ZURICH = 'Europe/Zurich';

/** A time of the file that is a date and time. */
function utc(text: string): StatedTime {
  return { text, instant: Date.parse(text) };
}

function servicePoint(key: string, times: ServicePointTimes): ServicePoint {
  return {
    kind: 'servicePoint',
    key,
    segmentIndex: 0,
    segmentProfileId: 'SP_A',
    location: 0,
    documentOrder: 0,
    kilometreReferences: [],
    timingPointId: key,
    tafTapLocationFound: true,
    times,
  };
}

const signal: JourneyPoint = {
  kind: 'signal',
  key: 'S1',
  segmentIndex: 0,
  segmentProfileId: 'SP_A',
  location: 0,
  documentOrder: 0,
  kilometreReferences: [],
  functions: [],
};

describe('defaultTimeDate', () => {
  // 23:30 UTC on 3 December is already 4 December in Zurich.
  const points: JourneyPoint[] = [
    servicePoint('A', { plannedArrival: utc('2026-12-02T08:00:00Z') }),
    servicePoint('B', {
      arrival: utc('2026-12-03T09:00:00Z'),
      departure: utc('2026-12-03T23:30:00Z'),
    }),
    servicePoint('C', {}),
    signal,
    servicePoint('D', {}),
  ];

  it('is the date of the nearest earlier Service Point that has a time, in the time zone', () => {
    expect(defaultTimeDate(points, 'D', ZURICH)).toBe('2026-12-04');
    expect(defaultTimeDate(points, 'C', ZURICH)).toBe('2026-12-04');
  });

  it('is the date of the Service Point itself when it has a time', () => {
    expect(defaultTimeDate(points, 'A', ZURICH)).toBe('2026-12-02');
  });

  it('is undefined when no Service Point up to this one has a time', () => {
    expect(defaultTimeDate([servicePoint('X', {}), ...points], 'X', ZURICH)).toBeUndefined();
  });
});
