import type { JourneyRow, ServicePointRow } from './journey-rows';
import { sharingLocationCode } from './shared-location';

function servicePoint(
  timingPointId: string,
  countryCode?: string,
  primaryLocationCode?: string,
): ServicePointRow {
  return {
    kind: 'servicePoint',
    key: `tp:${timingPointId}`,
    segmentIndex: 0,
    segmentProfileId: 'SP_1',
    location: 0,
    documentOrder: 0,
    timingPointId,
    tafTapLocationFound: true,
    countryCode,
    primaryLocationCode,
  };
}

describe('sharingLocationCode', () => {
  const north = servicePoint('TP_N', 'CH', '10007');
  const south = servicePoint('TP_S', 'CH', '10007');
  const other = servicePoint('TP_O', 'DE', '10007');
  const noCode = servicePoint('TP_X');
  const rows: JourneyRow[] = [
    north,
    other,
    {
      kind: 'signal',
      key: 'sig:S1',
      segmentIndex: 0,
      segmentProfileId: 'SP_1',
      location: 0,
      documentOrder: 1,
      functions: [],
    },
    south,
    noCode,
  ];

  it('lists the other Service Points with the same country and primary location code', () => {
    expect(sharingLocationCode(rows, north)).toEqual([south]);
  });

  it('lists none for a Service Point without a location code', () => {
    expect(sharingLocationCode([...rows, servicePoint('TP_Y')], noCode)).toEqual([]);
  });
});
