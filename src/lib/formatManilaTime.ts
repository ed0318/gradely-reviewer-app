import { manilaShifted } from './manilaDay';

/**
 * Dates and times as words in the phone's own language but on Manila's clock,
 * whatever zone the phone is set to. The instant is shifted to Manila's wall
 * clock and written in UTC, so no zone data is needed from the phone's `Intl`.
 * Pure, so they are tested.
 */

/** The date part of an instant, in Manila: `options` pick the parts (weekday, month, day, year). */
export function formatManilaDate(epochMs: number, options: Intl.DateTimeFormatOptions): string {
  return manilaShifted(epochMs).toLocaleDateString([], { ...options, timeZone: 'UTC' });
}

/** "7:00 PM" (or "19:00" on a 24-hour phone), Manila's clock. */
export function formatManilaClock(epochMs: number): string {
  return manilaShifted(epochMs).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
}

/** "Fri, Jan 16", the same shape the date field shows. */
export function formatManilaShortDay(epochMs: number): string {
  return formatManilaDate(epochMs, { weekday: 'short', month: 'short', day: 'numeric' });
}

/** "Wed, Nov 26 · 7:00 PM". */
export function formatManilaDayAndClock(epochMs: number): string {
  return `${formatManilaShortDay(epochMs)} · ${formatManilaClock(epochMs)}`;
}
