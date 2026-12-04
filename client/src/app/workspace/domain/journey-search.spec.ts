import { matchesSearch } from './journey-search';
import type { ServicePointRow, SignalRow } from './journey-rows';

const ALPWIL: ServicePointRow = {
  kind: 'servicePoint',
  key: 'tp:TP_AW',
  segmentIndex: 0,
  segmentProfileId: 'SP_1',
  location: 0,
  documentOrder: 0,
  timingPointId: 'TP_AW',
  tafTapLocationFound: true,
  name: 'Alpwil',
  abbreviation: 'AW',
  countryCode: 'CH',
  primaryLocationCode: '10001',
  stopSkipPass: 'Stopping_Point',
};

const SIGNAL: SignalRow = {
  kind: 'signal',
  key: 'sig:S1',
  segmentIndex: 0,
  segmentProfileId: 'SP_1',
  location: 400,
  documentOrder: 1,
  signalName: 'B400',
  functions: ['block'],
};

describe('matchesSearch', () => {
  it.each(['alp', 'aw', '1000', 'tp_a'])('finds a Service Point by %s', (query) => {
    expect(matchesSearch(ALPWIL, query)).toBe(true);
  });

  it('finds a Signal by its Signal name', () => {
    expect(matchesSearch(SIGNAL, ' b4 ')).toBe(true);
  });

  it('does not match the country code, the functions or a blank query', () => {
    expect(matchesSearch(ALPWIL, 'ch')).toBe(false);
    expect(matchesSearch(SIGNAL, 'block')).toBe(false);
    expect(matchesSearch(SIGNAL, '  ')).toBe(false);
  });
});
