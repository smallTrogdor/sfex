/**
 * The time zone of the browser, such as `Europe/Zurich`. The client shows and takes times in it, as
 * the driver's device in das_client does.
 */
export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
