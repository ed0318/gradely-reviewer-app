import type { LocalDay } from './studyTypes';

/**
 * Days and times as the student reads them: the phone's own language, but the
 * day and the clock are Manila's (`Fri, Jan 16`, `Friday, January 16`, `7:00 PM`).
 * The stored form stays 'YYYY-MM-DD' and `{ hour, minute }`.
 *
 * The date and time pickers only speak the phone's zone, so a stored day or
 * clock time goes to them as a `Date` whose own fields read that day or time,
 * and comes back from them by its fields: the phone's zone never changes what
 * was picked.
 */

/** A `Date` whose own fields read the stored day, for text and pickers. Day counting never uses it. */
export function dayToDate(day: LocalDay): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
}

/** The stored day a picker's `Date` shows: read from its own fields, not from the instant. */
export function dateToDay(date: Date): LocalDay {
  const pad = (n: number, width: number) => String(n).padStart(width, '0');
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`;
}

/** `Fri, Jan 16`, the same shape the date field shows. */
export function formatShortDay(day: LocalDay): string {
  return dayToDate(day).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

/** `Friday, January 16`, for a screen reader. */
export function formatLongDay(day: LocalDay): string {
  return dayToDate(day).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
}

/**
 * A `Date` whose own fields read that clock time, for the time picker. Set on a
 * fixed mid-January day: no zone shifts its clocks then, so every hour exists.
 */
export function clockToDate(hour: number, minute: number): Date {
  return new Date(2001, 0, 15, hour, minute, 0, 0);
}

/** `7:00 PM`. */
export function formatClock(hour: number, minute: number): string {
  return clockToDate(hour, minute).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
