import { manilaIsoDay, daysBetweenIso } from '@/lib/manilaDay';
import { formatManilaClock, formatManilaShortDay } from '@/lib/formatManilaTime';
import { NOTIFICATIONS_SCREEN } from './noticeWords';

/**
 * A notification's day and time as the list shows them, on Manila's clock (as the whole app is): "Today",
 * "Yesterday", then the app's short date with the weekday ("Fri, Jan 16"). Only rows that have rung are listed, so no "Tomorrow".
 */
export function noticeDayLabel(fireAt: number, now: number): string {
  const daysAgo = daysBetweenIso(manilaIsoDay(fireAt), manilaIsoDay(now));
  if (daysAgo <= 0) return NOTIFICATIONS_SCREEN.today;
  if (daysAgo === 1) return NOTIFICATIONS_SCREEN.yesterday;
  return formatManilaShortDay(fireAt);
}

/** "7:00 PM", or "19:00" on a 24-hour phone. */
export const noticeTimeLabel = (fireAt: number): string => formatManilaClock(fireAt);
