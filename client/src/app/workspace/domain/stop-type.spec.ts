import { canHaveStopType } from './stop-type';

describe('canHaveStopType', () => {
  it('lets only a stop have a Stop type', () => {
    expect(canHaveStopType('Stopping_Point')).toBe(true);
    expect(canHaveStopType('Skipped_Stopping_Point')).toBe(false);
    expect(canHaveStopType('Passing_Point')).toBe(false);
    expect(canHaveStopType(undefined)).toBe(false);
  });
});
