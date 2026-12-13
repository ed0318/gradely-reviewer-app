import { formatManilaClock, formatManilaDate } from './formatManilaTime';

/** A moment as words, in the phone's own language but on Manila's clock. Pure, so they are tested. */

const dayOf = (epochMs: number) => formatManilaDate(epochMs, { month: 'short', day: 'numeric', year: 'numeric' });

/** "Dec 8, 2026 · 9:41 AM". */
export function formatDateAndTime(epochMs: number): string {
  return `${dayOf(epochMs)} · ${formatManilaClock(epochMs)}`;
}

/** "Dec 8, 2026 at 9:41 AM": the same moment as a screen reader should say it. */
export function formatDateAndTimeSpoken(epochMs: number): string {
  return `${dayOf(epochMs)} at ${formatManilaClock(epochMs)}`;
}
