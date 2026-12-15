/** A time as the JourneyProfile states it. */
export interface StatedTime {
  /** The text of the file, such as `2026-12-04T10:27:30Z`. The Times tab shows it as it is. */
  readonly text: string;
  /** Milliseconds since 1970-01-01T00:00:00Z. Undefined when the text is no date and time. */
  readonly instant?: number;
}

/** The four times of a Service Point. A time the file does not state is undefined. */
export interface ServicePointTimes {
  /** The `TP_latestArrivalTime` of the constraint. */
  readonly arrival?: StatedTime;
  /** The `TP_PlannedLatestArrivalTime` of the constraint. */
  readonly plannedArrival?: StatedTime;
  /** The `departureTime` of `StoppingPointDepartureDetails`. */
  readonly departure?: StatedTime;
  /** The `plannedDepartureTime` of `StoppingPointDepartureDetails`. */
  readonly plannedDeparture?: StatedTime;
}

/** One of the four times of a Service Point. */
export type TimeField = keyof ServicePointTimes;

/** A date and a time of day in one time zone: `YYYY-MM-DD` and `HH:mm:ss`. */
export interface LocalTime {
  readonly date: string;
  readonly timeOfDay: string;
}

/** A date and time with a time zone, as `xs:dateTime` writes it. */
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

const DAY_MS = 86_400_000;

/** Reads a time of the file. Text that is no date and time keeps its text and has no instant. */
export function readStatedTime(text: string): StatedTime {
  const instant = DATE_TIME.test(text) ? Date.parse(text) : NaN;
  return Number.isNaN(instant) ? { text } : { text, instant };
}

/**
 * Whether the time can be set on a Service Point with these times. The XSD requires
 * `departureTime` on `StoppingPointDepartureDetails`, so a Planned departure time needs a
 * Departure time. The other three can always be set.
 */
export function canSetTime(times: ServicePointTimes, field: TimeField): boolean {
  return field !== 'plannedDeparture' || times.departure !== undefined;
}

/** The date and the time of day of an instant in the time zone. */
export function localTimeAt(instant: number, timeZone: string): LocalTime {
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
export function readLocalTime(
  time: StatedTime | undefined,
  timeZone: string,
): LocalTime | undefined {
  return time?.instant === undefined ? undefined : localTimeAt(time.instant, timeZone);
}

/**
 * The time of day of a Row as `hh:mm:s`, in the time zone. It cuts off after the tens of the
 * seconds and does not round, as das_client does. Text that is no date and time shows as it is.
 */
export function formatRowTime(time: StatedTime, timeZone: string): string {
  return readLocalTime(time, timeZone)?.timeOfDay.slice(0, 7) ?? time.text;
}

/**
 * The instant of a date and time of day in the time zone, to the second. A time of day that occurs
 * twice, when the clocks go back, is the earlier one. One that does not occur, when the clocks go
 * forward, moves on by the gap.
 */
export function instantOf(local: LocalTime, timeZone: string): number {
  const wallClock = Date.parse(`${local.date}T${local.timeOfDay}Z`);
  const offsetAt = (instant: number) => {
    const { date, timeOfDay } = localTimeAt(instant, timeZone);
    return Date.parse(`${date}T${timeOfDay}Z`) - Math.floor(instant / 1000) * 1000;
  };
  const candidates = [offsetAt(wallClock - DAY_MS), offsetAt(wallClock + DAY_MS)].map(
    (offset) => wallClock - offset,
  );
  const matching = candidates.filter((instant) => {
    const read = localTimeAt(instant, timeZone);
    return read.date === local.date && read.timeOfDay === local.timeOfDay;
  });
  return Math.min(...(matching.length > 0 ? matching : [candidates[0]]));
}

/**
 * How far a time is from its planned time, with a sign, as `+m:ss` or `−m:ss`, from the exact
 * seconds. Undefined when the two are equal, or when either is missing or no date and time.
 */
export function timeDifference(
  time: StatedTime | undefined,
  planned: StatedTime | undefined,
): string | undefined {
  const a = time?.instant;
  const b = planned?.instant;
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
