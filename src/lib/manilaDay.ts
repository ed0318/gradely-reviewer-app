/**
 * Calendar days and wall-clock times in the server's zone, Asia/Manila (the
 * API's `APP_TIMEZONE`).
 *
 * "Today", a streak, an ad window and every time shown are Manila's, whatever
 * zone the phone is in: a student who changes the phone's zone to the other
 * side of the date line must not gain or lose most of a day. Manila has kept
 * UTC+8 all year since 1978, so the offset is fixed and no zone data is needed
 * (and none of this depends on the phone's `Intl` knowing the zone).
 *
 * Epoch milliseconds are real instants; read them with `serverNow()`
 * (`serverClock.ts`), never with the phone's clock.
 */
export const SERVER_UTC_OFFSET_MS = 8 * 60 * 60 * 1000;

/** The zone's name, for the places that must say it (copy, an `Intl` option). */
export const SERVER_TIME_ZONE = 'Asia/Manila';

const DAY_MS = 24 * 60 * 60 * 1000;

const pad2 = (n: number) => String(n).padStart(2, '0');

/** What the clock on a Manila wall shows at an instant. `month` is 1 to 12; `weekday` is 0 (Sunday) to 6. */
export type ManilaParts = { year: number; month: number; day: number; hour: number; minute: number; weekday: number };

/**
 * A `Date` whose UTC fields are the Manila wall clock at the instant. Format it
 * with `timeZone: 'UTC'` to get Manila words in the phone's language.
 */
export function manilaShifted(ms: number): Date {
  return new Date(ms + SERVER_UTC_OFFSET_MS);
}

/** The Manila date and clock at an instant. */
export function manilaParts(at: Date | number): ManilaParts {
  const shifted = manilaShifted(typeof at === 'number' ? at : at.getTime());
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    weekday: shifted.getUTCDay(),
  };
}

/**
 * The instant at which Manila's wall clock reads this date and time. `month` is
 * 1 to 12; a `day` or `hour` past the end rolls over into the next month or day.
 */
export function manilaEpoch(year: number, month: number, day: number, hour = 0, minute = 0): number {
  return Date.UTC(year, month - 1, day, hour, minute, 0, 0) - SERVER_UTC_OFFSET_MS;
}

/** The Manila day at an instant, as `YYYY-MM-DD`. */
export function manilaIsoDay(at: Date | number): string {
  const { year, month, day } = manilaParts(at);
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

/** Whole days from one `YYYY-MM-DD` to another. Negative when `to` is earlier. */
export function daysBetweenIso(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / DAY_MS);
}

/** The next Manila midnight after an instant, epoch ms. */
export function nextManilaMidnight(ms: number): number {
  return Math.floor((ms + SERVER_UTC_OFFSET_MS) / DAY_MS) * DAY_MS + DAY_MS - SERVER_UTC_OFFSET_MS;
}

/**
 * For the phone's date and time pickers, which only speak the phone's zone: a
 * `Date` whose own (phone-zone) fields read the Manila wall clock at the
 * instant. The picker shows those fields and hands back a `Date` with the same
 * fields, which `manilaEpochOfWallClock` turns back into a real instant. The
 * zone the phone is in never reaches the instant. The year, month and day are
 * set after a safe hour, so a day on which the phone's zone skips an hour
 * still keeps its date.
 */
export function manilaWallClockDate(ms: number): Date {
  const { year, month, day, hour, minute } = manilaParts(ms);
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  date.setHours(hour, minute, 0, 0);
  // In a skipped hour of the phone's zone, `setHours` moves on to the next hour the zone has, on the same day: the
  // picker then shows that hour. Only when that would roll the date over is the day kept, at noon.
  if (date.getDate() !== day) return new Date(year, month - 1, day, 12, 0, 0, 0);
  return date;
}

/** The instant at which Manila's wall clock reads what the picker's `Date` shows in the phone's own fields. */
export function manilaEpochOfWallClock(date: Date): number {
  return manilaEpoch(date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes());
}

/** A day of the Manila calendar, midnight to midnight, as the instant it starts. */
export function manilaStartOfDay(ms: number): number {
  return nextManilaMidnight(ms) - DAY_MS;
}
