import { formatManilaClock, formatManilaDate } from '@/lib/formatManilaTime';
import { manilaParts } from '@/lib/manilaDay';
import { serverNow } from '@/lib/serverClock';

/**
 * How the Backup screen writes dates and sizes. In the phone's own language but
 * on Manila's calendar and clock; the year is left off a date in the current
 * year. `now` is the server's time.
 */

function withYearWhenNotThisYear(date: Date, now: Date): Intl.DateTimeFormatOptions {
  return manilaParts(date).year === manilaParts(now).year ? {} : { year: 'numeric' };
}

/** "Mon, Dec 7" (with the year when it is not this year). */
export function formatBackupDay(date: Date, now: Date = new Date(serverNow())): string {
  return formatManilaDate(date.getTime(), { weekday: 'short', month: 'short', day: 'numeric', ...withYearWhenNotThisYear(date, now) });
}

/** "DEC 7": the header's "LAST BACKUP" date. */
export function formatBackupShortDay(date: Date, now: Date = new Date(serverNow())): string {
  return formatManilaDate(date.getTime(), { month: 'short', day: 'numeric', ...withYearWhenNotThisYear(date, now) }).toUpperCase();
}

/** "Mon, Dec 7 at 3:04 PM". */
export function formatBackupMoment(epochMs: number, now: Date = new Date(serverNow())): string {
  return `${formatBackupDay(new Date(epochMs), now)} at ${formatManilaClock(epochMs)}`;
}

/** A backup's header date (ISO text), as a Date; null when the file's date could not be read. */
export function parseBackupDate(createdAt: string | null): Date | null {
  if (!createdAt) return null;
  const date = new Date(createdAt);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** 812 -> "812 B", 48,000 -> "47 KB", 3.2 million -> "3.1 MB". */
export function formatBackupSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
