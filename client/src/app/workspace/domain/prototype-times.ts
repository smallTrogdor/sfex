// PROTOTYPE (#142): the four times and the Stop type of a Service Point, with the helpers the
// three variants share. Throwaway with the prototype.

/** The four times, each as the UTC text in the file, such as `2026-12-04T10:27:30Z`. */
export interface ServicePointTimes {
  readonly arrival?: string;
  readonly plannedArrival?: string;
  readonly departure?: string;
  readonly plannedDeparture?: string;
}

export type TimeField = keyof ServicePointTimes;

export const TIME_FIELDS: readonly { readonly field: TimeField; readonly label: string }[] = [
  { field: 'plannedArrival', label: 'Planned arrival time' },
  { field: 'arrival', label: 'Arrival time' },
  { field: 'plannedDeparture', label: 'Planned departure time' },
  { field: 'departure', label: 'Departure time' },
];

export interface StopType {
  /** The `teltsi_TrainActivityType` code. */
  readonly activity: string;
  readonly mandatoryStop?: boolean;
  readonly plannedStop?: boolean;
}

/** The standard activity codes, each with a label in our own wording. */
export const ACTIVITIES: readonly { readonly code: string; readonly label: string }[] = [
  { code: '0001', label: 'Commercial stop' },
  { code: '0002', label: 'Operational stop' },
  { code: '0003', label: 'Service stop' },
  { code: '0004', label: 'System stop' },
  { code: '0005', label: 'Reversing stop' },
  { code: '0006', label: 'Reversing move or driver changes ends' },
  { code: '0007', label: 'Locomotive runs round the train' },
  { code: '0008', label: 'Technical check of coaches or wagons' },
  { code: '0009', label: 'Change of gauge' },
  { code: '0010', label: 'Attach engine or unit' },
  { code: '0011', label: 'Detach engine or unit' },
  { code: '0012', label: 'Change engine' },
  { code: '0013', label: 'Attach coach or wagon' },
  { code: '0014', label: 'Detach coach or wagon' },
  { code: '0015', label: 'Attach and detach coach or wagon' },
  { code: '0016', label: 'Attach train' },
  { code: '0017', label: 'Split train' },
  { code: '0018', label: 'Parking of vehicle' },
  { code: '0019', label: 'Mail or parcel service' },
  { code: '0020', label: 'Shunting' },
  { code: '0021', label: 'Shunting service' },
  { code: '0022', label: 'Terminal service' },
  { code: '0023', label: 'Driver change' },
  { code: '0024', label: 'Driver break' },
  { code: '0025', label: 'Crew change' },
  { code: '0026', label: 'Customs and passport' },
  { code: '0027', label: 'Other stop reason' },
  { code: '0028', label: 'Boarding only' },
  { code: '0029', label: 'Disembarking only' },
];

/** The label of an activity code. An unknown code has none and shows as it is in the file. */
export function activityLabel(code: string): string | undefined {
  return ACTIVITIES.find((activity) => activity.code === code)?.label;
}

function two(value: number): string {
  return String(value).padStart(2, '0');
}

function parse(utc: string | undefined): Date | undefined {
  const date = utc ? new Date(utc) : undefined;
  return date && !Number.isNaN(date.getTime()) ? date : undefined;
}

/** The time of day in the browser's time zone: `HH:mm:ss`, or `HH:mm` without seconds. */
export function formatTime(utc: string | undefined, seconds = true): string {
  const date = parse(utc);
  if (!date) {
    return utc ?? '';
  }
  const text = `${two(date.getHours())}:${two(date.getMinutes())}`;
  return seconds ? `${text}:${two(date.getSeconds())}` : text;
}

/**
 * The time of day for a Row, in the browser's time zone: `hh:mm:s`, rounded to the nearest ten
 * seconds, so 11:29:08 shows as `11:29:1` and 11:29:56 as `11:30:0`.
 */
export function formatRowTime(utc: string | undefined): string {
  const date = parse(utc);
  if (!date) {
    return utc ?? '';
  }
  const rounded = new Date(Math.round(date.getTime() / 10_000) * 10_000);
  return formatTime(rounded.toISOString()).slice(0, 7);
}

/** The date in the browser's time zone as `YYYY-MM-DD`. */
export function localDate(utc: string | undefined): string | undefined {
  const date = parse(utc);
  return date && `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** A `YYYY-MM-DD` date for reading, such as "Fri 4 Dec 2026". */
export function formatDate(date: string | undefined): string {
  return date
    ? new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';
}

/** Whole days from one `YYYY-MM-DD` date to another. */
export function dayOffset(from: string | undefined, to: string | undefined): number {
  return from && to
    ? Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000)
    : 0;
}

/** The UTC text of a local date and a local time of day, to the second. */
export function toUtc(date: string, time: string): string | undefined {
  const withSeconds = /^\d{1,2}:\d{2}$/.test(time.trim()) ? `${time.trim()}:00` : time.trim();
  const local = parse(`${date}T${withSeconds.padStart(8, '0')}`);
  return local && `${local.toISOString().slice(0, 19)}Z`;
}

/** The first of the four times that the Service Point has, arrival before departure. */
export function firstTime(times: ServicePointTimes): string | undefined {
  return times.arrival ?? times.plannedArrival ?? times.departure ?? times.plannedDeparture;
}

/** How far the plain time is from the planned one, such as `+0:09`. Empty when they are equal. */
export function delta(plain: string | undefined, planned: string | undefined): string {
  const a = parse(plain);
  const b = parse(planned);
  if (!a || !b || a.getTime() === b.getTime()) {
    return '';
  }
  const seconds = Math.round((a.getTime() - b.getTime()) / 1000);
  const abs = Math.abs(seconds);
  return `${seconds < 0 ? '−' : '+'}${Math.floor(abs / 60)}:${two(abs % 60)}`;
}
