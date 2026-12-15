import { TestBed } from '@angular/core/testing';
import timesJourneyProfile from './fixtures/SFERA_JP_TIMES.xml' with { loader: 'text' };
import longSegment from './fixtures/SFERA_SP_LONG.xml' with { loader: 'text' };
import shortSegment from './fixtures/SFERA_SP_SHORT.xml' with { loader: 'text' };
import type { ServicePoint, StatedTime } from '../domain';
import { WorkspaceStore } from './workspace-store';

const JP = new File([timesJourneyProfile], 'SFERA_JP_TIMES.xml');
const SP_LONG = new File([longSegment], 'SFERA_SP_LONG.xml');
const SP_SHORT = new File([shortSegment], 'SFERA_SP_SHORT.xml');

const ALPWIL = 'tp:SP_LONG/Alpwil';
const BACHTAL = 'tp:SP_LONG/Bachtal';
const GLEISDREIECK = 'tp:SP_LONG/Gleisdreieck';
const BACHTAL_SHORT = 'tp:SP_SHORT/Bachtal';
const CHILCHBERG = 'tp:SP_SHORT/Chilchberg';

/** A time of the file that is a date and time, as the store projects it. */
function utc(text: string): StatedTime {
  return { text, instant: Date.parse(text) };
}

describe('WorkspaceStore times and Stop types', () => {
  let store: WorkspaceStore;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [WorkspaceStore] });
    store = TestBed.inject(WorkspaceStore);
    await store.stageUpload([JP, SP_LONG, SP_SHORT]);
    await store.confirmUpload();
  });

  function servicePoint(key: string): ServicePoint {
    const found = store.journeyPoints().find((candidate) => candidate.key === key);
    if (found?.kind !== 'servicePoint') {
      throw new Error(`No Service Point ${key}`);
    }
    return found;
  }

  /** The JourneyProfile as exported now. */
  function journeyProfile(): string {
    return store.journeyFileText('SFERA_JP_TIMES.xml') ?? '';
  }

  /** The text of the constraint of the TP_ID within the SegmentProfileReference of the SP_ID. */
  function constraint(segmentProfileId: string, timingPointId: string): string {
    const reference = new RegExp(
      `<SegmentProfileReference SP_ID="${segmentProfileId}"[\\s\\S]*?</SegmentProfileReference>`,
    ).exec(journeyProfile())?.[0];
    return (
      reference
        ?.split(/(?=<TimingPointConstraints[ >])/)
        .find((part) => part.includes(`TP_ID="${timingPointId}"`))
        ?.replace(/<\/TimingPointConstraints>[\s\S]*/, '</TimingPointConstraints>') ?? ''
    );
  }

  describe('reading', () => {
    it('reads the four times of each Service Point as the file holds them', () => {
      expect(servicePoint(ALPWIL).times).toEqual({
        departure: utc('2026-12-03T08:01:00Z'),
        plannedDeparture: utc('2026-12-03T08:00:00Z'),
      });
      expect(servicePoint(BACHTAL).times).toEqual({
        arrival: utc('2026-12-03T08:30:02Z'),
        plannedArrival: utc('2026-12-03T08:30:00Z'),
      });
      expect(servicePoint(GLEISDREIECK).times).toEqual({
        plannedArrival: utc('2026-12-03T08:40:00Z'),
      });
      expect(servicePoint(BACHTAL_SHORT).times).toEqual({ arrival: { text: 'at noon' } });
    });

    it('reads the first StopType as the Stop type, with whether it is mandatory and planned', () => {
      expect(servicePoint(ALPWIL).stopType).toEqual({
        activity: '0001',
        mandatoryStop: true,
        plannedStop: false,
      });
      expect(servicePoint(GLEISDREIECK).stopType).toEqual({ activity: 'CZ01' });
      expect(servicePoint(CHILCHBERG).stopType).toBeUndefined();
    });
  });

  describe('editing the arrival', () => {
    it('sets an Arrival time and leaves the Planned arrival time alone', () => {
      store.setTime(BACHTAL, 'arrival', Date.parse('2026-12-03T08:31:00Z'));

      expect(servicePoint(BACHTAL).times).toEqual({
        arrival: utc('2026-12-03T08:31:00Z'),
        plannedArrival: utc('2026-12-03T08:30:00Z'),
      });
      expect(constraint('SP_LONG', 'Bachtal')).toContain(
        'TP_latestArrivalTime="2026-12-03T08:31:00Z" TP_PlannedLatestArrivalTime="2026-12-03T08:30:00Z"',
      );
    });

    it('adds a Planned arrival time to a Service Point without one', () => {
      store.setTime(CHILCHBERG, 'plannedArrival', Date.parse('2026-12-03T08:59:00Z'));

      expect(servicePoint(CHILCHBERG).times).toEqual({
        arrival: utc('2026-12-03T09:00:00Z'),
        plannedArrival: utc('2026-12-03T08:59:00Z'),
      });
    });

    it('clears a time by removing its attribute', () => {
      store.setTime(BACHTAL, 'plannedArrival', undefined);

      expect(servicePoint(BACHTAL).times).toEqual({ arrival: utc('2026-12-03T08:30:02Z') });
      expect(constraint('SP_LONG', 'Bachtal')).not.toContain('TP_PlannedLatestArrivalTime');
    });

    it('sets a time on a pass and on a skip too', () => {
      store.setTime(BACHTAL_SHORT, 'arrival', Date.parse('2026-12-03T08:50:00Z'));

      expect(servicePoint(BACHTAL_SHORT).times).toEqual({ arrival: utc('2026-12-03T08:50:00Z') });
    });
  });

  describe('editing the departure', () => {
    it('changes a Departure time and leaves the Planned departure time alone', () => {
      store.setTime(ALPWIL, 'departure', Date.parse('2026-12-03T08:02:30Z'));

      expect(servicePoint(ALPWIL).times).toEqual({
        departure: utc('2026-12-03T08:02:30Z'),
        plannedDeparture: utc('2026-12-03T08:00:00Z'),
      });
      expect(constraint('SP_LONG', 'Alpwil')).toContain(
        '<StoppingPointDepartureDetails departureTime="2026-12-03T08:02:30Z" plannedDepartureTime="2026-12-03T08:00:00Z" leaveASAP="true"/>',
      );
    });

    it('creates StoppingPointDepartureDetails before TimingPointConstraints_NSPs', () => {
      store.setTime(CHILCHBERG, 'departure', Date.parse('2026-12-03T09:02:00Z'));

      expect(servicePoint(CHILCHBERG).times.departure).toEqual(utc('2026-12-03T09:02:00Z'));
      expect(constraint('SP_SHORT', 'Chilchberg')).toMatch(
        /<\/TimingPointReference>\s*<StoppingPointDepartureDetails departureTime="2026-12-03T09:02:00Z"\/>\s*<TimingPointConstraints_NSPs>/,
      );
    });

    it('creates StoppingPointDepartureDetails after StoppingPointInformation', () => {
      store.setTime(GLEISDREIECK, 'departure', Date.parse('2026-12-03T08:42:00Z'));

      expect(constraint('SP_LONG', 'Gleisdreieck')).toMatch(
        /<\/StoppingPointInformation>\s*<StoppingPointDepartureDetails departureTime="2026-12-03T08:42:00Z"\/>\s*<\/TimingPointConstraints>/,
      );
    });

    it('removes the whole StoppingPointDepartureDetails when the Departure time is cleared', () => {
      store.setTime(ALPWIL, 'departure', undefined);

      expect(servicePoint(ALPWIL).times).toEqual({});
      expect(constraint('SP_LONG', 'Alpwil')).not.toContain('StoppingPointDepartureDetails');
    });

    it('clears the Planned departure time on its own', () => {
      store.setTime(ALPWIL, 'plannedDeparture', undefined);

      expect(servicePoint(ALPWIL).times).toEqual({ departure: utc('2026-12-03T08:01:00Z') });
    });

    it('sets no Planned departure time while the Service Point has no Departure time', () => {
      const before = journeyProfile();

      store.setTime(CHILCHBERG, 'plannedDeparture', Date.parse('2026-12-03T09:01:00Z'));

      expect(journeyProfile()).toBe(before);
      expect(servicePoint(CHILCHBERG).times.plannedDeparture).toBeUndefined();
    });
  });

  describe('editing the Stop type', () => {
    it('adds a commercial stop, with StoppingPointInformation before the departure and the NSPs', () => {
      store.setTime(CHILCHBERG, 'departure', Date.parse('2026-12-03T09:02:00Z'));

      store.addStopType(CHILCHBERG);

      expect(servicePoint(CHILCHBERG).stopType).toEqual({ activity: '0001' });
      expect(constraint('SP_SHORT', 'Chilchberg')).toMatch(
        /<\/TimingPointReference>\s*<StoppingPointInformation>\s*<StopType>\s*<teltsi_TrainActivityType>0001<\/teltsi_TrainActivityType>\s*<\/StopType>\s*<\/StoppingPointInformation>\s*<StoppingPointDepartureDetails [^>]*\/>\s*<TimingPointConstraints_NSPs>/,
      );
    });

    it('adds no Stop type to a skip or a pass', () => {
      const before = journeyProfile();

      store.addStopType(BACHTAL);

      expect(journeyProfile()).toBe(before);
    });

    it('changes the activity and writes mandatoryStop and plannedStop as true or false', () => {
      store.setStopType(GLEISDREIECK, {
        activity: '0002',
        mandatoryStop: false,
        plannedStop: true,
      });

      expect(servicePoint(GLEISDREIECK).stopType).toEqual({
        activity: '0002',
        mandatoryStop: false,
        plannedStop: true,
      });
      expect(constraint('SP_LONG', 'Gleisdreieck')).toMatch(
        /<StopType plannedStop="true" mandatoryStop="false">\s*<teltsi_TrainActivityType>0002</,
      );
    });

    it('removes an attribute that is no longer stated, and keeps the rest of the StopType', () => {
      store.setStopType(ALPWIL, { activity: '0001', plannedStop: false });

      expect(servicePoint(ALPWIL).stopType).toEqual({ activity: '0001', plannedStop: false });
      expect(constraint('SP_LONG', 'Alpwil')).toContain('<StopType plannedStop="0">');
      expect(constraint('SP_LONG', 'Alpwil')).toContain('0028');
    });

    it('keeps an activity code without a label through another edit', () => {
      store.setStopType(GLEISDREIECK, { activity: 'CZ01', mandatoryStop: true });

      expect(servicePoint(GLEISDREIECK).stopType).toEqual({
        activity: 'CZ01',
        mandatoryStop: true,
      });
      expect(constraint('SP_LONG', 'Gleisdreieck')).toContain(
        '<teltsi_TrainActivityType>CZ01</teltsi_TrainActivityType>',
      );
    });

    it('removes the Stop type, and StoppingPointInformation once it holds nothing', () => {
      store.addStopType(CHILCHBERG);

      store.removeStopType(CHILCHBERG);

      expect(servicePoint(CHILCHBERG).stopType).toBeUndefined();
      expect(constraint('SP_SHORT', 'Chilchberg')).not.toContain('StoppingPointInformation');
    });

    it('keeps StoppingPointInformation when it carries other content', () => {
      store.removeStopType(GLEISDREIECK);

      expect(servicePoint(GLEISDREIECK).stopType).toBeUndefined();
      expect(constraint('SP_LONG', 'Gleisdreieck')).toMatch(
        /<StoppingPointInformation openingDoorSide="right"\/>|<StoppingPointInformation openingDoorSide="right">\s*<\/StoppingPointInformation>/,
      );
    });

    it('removes every StopType when the stop becomes a skip or a pass, and leaves the times alone', () => {
      store.setStopSkipPass(ALPWIL, 'Passing_Point');

      expect(servicePoint(ALPWIL).stopType).toBeUndefined();
      expect(servicePoint(ALPWIL).times).toEqual({
        departure: utc('2026-12-03T08:01:00Z'),
        plannedDeparture: utc('2026-12-03T08:00:00Z'),
      });
      expect(constraint('SP_LONG', 'Alpwil')).not.toContain('StopType');
      expect(constraint('SP_LONG', 'Alpwil')).not.toContain('StoppingPointInformation');
    });
  });

  describe('End of Journey', () => {
    /** The `TP_Information` of the constraint, or undefined when it has none. */
    function information(segmentProfileId: string, timingPointId: string): string | undefined {
      return /TP_Information="([^"]*)"/.exec(
        constraint(segmentProfileId, timingPointId).split('>')[0],
      )?.[1];
    }

    function marks(): (string | undefined)[] {
      return [
        information('SP_LONG', 'Alpwil'),
        information('SP_LONG', 'Bachtal'),
        information('SP_LONG', 'Gleisdreieck'),
        information('SP_SHORT', 'Bachtal'),
        information('SP_SHORT', 'Chilchberg'),
      ];
    }

    const NEUDORF = {
      kind: 'servicePoint',
      name: 'Neudorf',
      abbreviation: 'ND',
      countryCode: 'CH',
      primaryLocationCode: '00777',
      stopSkipPass: 'Stopping_Point',
    } as const;

    it('leaves an uploaded file alone, even with its mark in the wrong place', () => {
      expect(marks()).toEqual([undefined, undefined, 'End_of_Journey', 'None', undefined]);
    });

    it('leaves the mark alone at an edit that adds, removes or moves no Service Point', () => {
      store.setTime(CHILCHBERG, 'arrival', Date.parse('2026-12-03T09:01:00Z'));
      store.setServicePointName(ALPWIL, 'Alpwil Nord');

      expect(marks()).toEqual([undefined, undefined, 'End_of_Journey', 'None', undefined]);
    });

    it('marks a Service Point added behind the last one, and removes the stray mark', () => {
      const result = store.addJourneyPoint(NEUDORF, store.journeyPoints().length);
      const timingPointId = result.ok ? result.key.replace('tp:SP_SHORT/', '') : '';

      expect(information('SP_SHORT', timingPointId)).toBe('End_of_Journey');
      expect(marks()).toEqual([undefined, undefined, undefined, 'None', undefined]);
    });

    it('moves the mark to the new last Service Point when the last one is deleted', () => {
      store.deleteJourneyPoint(CHILCHBERG);

      expect(information('SP_SHORT', 'Bachtal')).toBe('End_of_Journey');
      expect(marks().slice(0, 3)).toEqual([undefined, undefined, undefined]);
    });

    it('moves the mark with a Service Point dragged to or from the last place', () => {
      const last = store.journeyPoints().length - 1;

      store.moveJourneyPoint(BACHTAL_SHORT, last);

      expect(store.journeyPoints().at(-1)?.key).toBe(BACHTAL_SHORT);
      expect(marks()).toEqual([undefined, undefined, undefined, 'End_of_Journey', undefined]);
    });

    it('moves the mark when a new location takes a Service Point to the last place', () => {
      store.setLocation(BACHTAL_SHORT, 900);

      expect(marks()).toEqual([undefined, undefined, undefined, 'End_of_Journey', undefined]);
    });
  });
});
