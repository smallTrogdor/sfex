/**
 * The four times of a Service Point, each as the UTC text the JourneyProfile holds, such as
 * `2026-12-04T10:27:30Z`. A time the file does not state is undefined.
 */
export interface ServicePointTimes {
  /** The `TP_latestArrivalTime` of the constraint. */
  readonly arrival?: string;
  /** The `TP_PlannedLatestArrivalTime` of the constraint. */
  readonly plannedArrival?: string;
  /** The `departureTime` of `StoppingPointDepartureDetails`. */
  readonly departure?: string;
  /** The `plannedDepartureTime` of `StoppingPointDepartureDetails`. */
  readonly plannedDeparture?: string;
}

/** One of the four times of a Service Point. */
export type TimeField = keyof ServicePointTimes;

/**
 * Whether the time can be set on a Service Point with these times. The XSD requires
 * `departureTime` on `StoppingPointDepartureDetails`, so a Planned departure time needs a
 * Departure time. The other three can always be set.
 */
export function canSetTime(times: ServicePointTimes, field: TimeField): boolean {
  return field !== 'plannedDeparture' || times.departure !== undefined;
}

/** A date and a time of day in one time zone: `YYYY-MM-DD` and `HH:mm:ss`. */
export interface LocalTime {
  readonly date: string;
  readonly timeOfDay: string;
}

/** A date and time with a time zone, as `xs:dateTime` writes it. */
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

/** The instant of a date and time text, or undefined when the text is no date and time. */
function readInstant(text: string | undefined): number | undefined {
  const instant = text !== undefined && DATE_TIME.test(text) ? Date.parse(text) : NaN;
  return Number.isNaN(instant) ? undefined : instant;
}

/** The date and the time of day of an instant in the time zone. */
function localParts(instant: number, timeZone: string): LocalTime {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? '';
  return {
    date: `${part('year')}-${part('month')}-${part('day')}`,
    timeOfDay: `${part('hour')}:${part('minute')}:${part('second')}`,
  };
}

/**
 * The date and the time of day of a time in the time zone. Undefined when the file states no time,
 * or text that is no date and time.
 */
export function readLocalTime(text: string | undefined, timeZone: string): LocalTime | undefined {
  const instant = readInstant(text);
  return instant === undefined ? undefined : localParts(instant, timeZone);
}

/**
 * The time of day of a Row as `hh:mm:s`, in the time zone. It cuts off after the tens of the
 * seconds and does not round, as das_client does. Text that is no date and time shows as it is.
 */
export function formatRowTime(text: string, timeZone: string): string {
  return readLocalTime(text, timeZone)?.timeOfDay.slice(0, 7) ?? text;
}

const DAY_MS = 86_400_000;

/**
 * The UTC text of a date and time of day in the time zone, to the second with a `Z`, such as
 * TMS VAD writes it. A time of day that occurs twice, when the clocks go back, is the earlier one.
 * One that does not occur, when the clocks go forward, moves on by the gap.
 */
export function writeTime(local: LocalTime, timeZone: string): string {
  const wallClock = Date.parse(`${local.date}T${local.timeOfDay}Z`);
  const offsetAt = (instant: number) => {
    const { date, timeOfDay } = localParts(instant, timeZone);
    return Date.parse(`${date}T${timeOfDay}Z`) - Math.floor(instant / 1000) * 1000;
  };
  const candidates = [offsetAt(wallClock - DAY_MS), offsetAt(wallClock + DAY_MS)].map(
    (offset) => wallClock - offset,
  );
  const matching = candidates.filter((instant) => {
    const read = localParts(instant, timeZone);
    return read.date === local.date && read.timeOfDay === local.timeOfDay;
  });
  const instant = Math.min(...(matching.length > 0 ? matching : [candidates[0]]));
  return `${new Date(instant).toISOString().slice(0, 19)}Z`;
}

/**
 * How far a time is from its planned time, with a sign, as `+m:ss` or `−m:ss`, from the exact
 * seconds. Undefined when the two are equal, or when either is missing or no date and time.
 */
export function timeDifference(
  time: string | undefined,
  planned: string | undefined,
): string | undefined {
  const a = readInstant(time);
  const b = readInstant(planned);
  if (a === undefined || b === undefined) {
    return undefined;
  }
  const seconds = Math.round(Math.abs(a - b) / 1000);
  if (seconds === 0) {
    return undefined;
  }
  const sign = a > b ? '+' : '−';
  return `${sign}${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * A time of day typed as `HH:mm:ss` or `HH:mm`, as `HH:mm:ss`. Hours and minutes alone get zero
 * seconds. Undefined when the text is no time of day.
 */
export function parseTimeOfDay(text: string): string | undefined {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(text.trim());
  if (!match) {
    return undefined;
  }
  const [hours, minutes, seconds] = [match[1], match[2], match[3] ?? '00'].map(Number);
  return hours < 24 && minutes < 60 && seconds < 60
    ? [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':')
    : undefined;
}
