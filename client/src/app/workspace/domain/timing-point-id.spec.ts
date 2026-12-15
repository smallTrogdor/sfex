import type { JourneyPoint, ServicePoint } from './journey-points';
import { completeTimingPointId, timingPointIdOccurrences } from './timing-point-id';

function servicePoint(segmentProfileId: string, timingPointId: string): ServicePoint {
  return {
    kind: 'servicePoint',
    key: `tp:${segmentProfileId}/${timingPointId}`,
    segmentIndex: 0,
    segmentProfileId,
    location: 0,
    documentOrder: 0,
    kilometreReferences: [],
    timingPointId,
    tafTapLocationFound: true,
    times: {},
  };
}

describe('timingPointIdOccurrences', () => {
  const journeyPoints: JourneyPoint[] = [
    servicePoint('SP_A', 'LU'),
    servicePoint('SP_A', 'ZH'),
    {
      kind: 'signal',
      key: 'sig:SP_A/LU',
      segmentIndex: 0,
      segmentProfileId: 'SP_A',
      location: 0,
      documentOrder: 1,
      kilometreReferences: [],
      functions: [],
    },
    servicePoint('SP_B', 'LU'),
    servicePoint('SP_C', 'LU'),
  ];

  it('counts the Service Points of the Journey with the TP_ID, the given one included', () => {
    expect(timingPointIdOccurrences(journeyPoints, 'LU')).toBe(3);
  });

  it('counts one for a TP_ID that one Service Point has', () => {
    expect(timingPointIdOccurrences(journeyPoints, 'ZH')).toBe(1);
  });
});

describe('completeTimingPointId', () => {
  it('trims the TP_ID and refuses a blank one', () => {
    expect(completeTimingPointId(' LU ')).toBe('LU');
    expect(completeTimingPointId('   ')).toBeUndefined();
  });
});
