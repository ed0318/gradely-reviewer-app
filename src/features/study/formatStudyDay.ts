import { toLocalDay } from './studyCalendar';
import type { LocalDay } from './studyTypes';

/**
 * Days and times as the student reads them: the phone's own locale and time
 * zone (`Fri, Jan 16`, `Friday, January 16`, `7:00 PM`). The stored form stays
 * 'YYYY-MM-DD' and `{ hour, minute }`.
 */

/** The phone's local midnight at the start of a stored day. Only for text and pickers; day counting never uses it. */
export function dayToDate(day: LocalDay): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
}

export function dateToDay(date: Date): LocalDay {
  return toLocalDay(date.getTime());
}

/** `Fri, Jan 16`, the same shape the date field shows. */
export function formatShortDay(day: LocalDay): string {
  return dayToDate(day).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

/** `Friday, January 16`, for a screen reader. */
export function formatLongDay(day: LocalDay): string {
  return dayToDate(day).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
}

/** A moment today at that clock time, for the time picker. */
export function clockToDate(hour: number, minute: number): Date {
  const moment = new Date();
  moment.setHours(hour, minute, 0, 0);
  return moment;
}

/** `7:00 PM`. */
export function formatClock(hour: number, minute: number): string {
  return clockToDate(hour, minute).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
