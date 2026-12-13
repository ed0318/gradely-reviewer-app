import { manilaParts, SERVER_TIME_ZONE } from '@/lib/manilaDay';
import { formatPointsWithUnit, pointWord, UNITS_PER_POINT } from '@/lib/pointUnits';

/** "1 point", "0.25 points", "7.5 points", "0 points": "point" only for exactly 1 (`pointWord`). */
export function describePoints(units: number): string {
  return formatPointsWithUnit(units);
}

/** The whole points that can be sent: always rounded down, since only whole points are sent. */
export function floorToWholePoints(units: number): number {
  return Math.floor(Math.max(0, units) / UNITS_PER_POINT);
}

/** "1 point" or "95 points", for a count of whole points. */
export function describeWholePoints(points: number): string {
  return `${points.toLocaleString('en-US')} ${pointWord(points)}`;
}

export type DateParts = { year: number; month: number; day: number; hour: number; minute: number };

/**
 * The date and clock of an instant in Manila, the server's zone, whatever zone the phone is in (or `timeZone`, for
 * tests), 24-hour. One reader for every screen that shows a time. Manila is read by arithmetic: no zone data is needed.
 */
export function readDateParts(date: Date, timeZone: string = SERVER_TIME_ZONE): DateParts {
  if (timeZone === SERVER_TIME_ZONE) {
    const { year, month, day, hour, minute } = manilaParts(date);
    return { year, month, day, hour, minute };
  }
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { year: read('year'), month: read('month'), day: read('day'), hour: read('hour') % 24, minute: read('minute') };
}

/**
 * "12:00 PM": the clock time of an ISO instant in Manila (or `timeZone`, for
 * tests). Built from parts, not from `Intl`'s own time format,
 * whose spacing differs between engines.
 */
export function formatClockTime(isoTime: string | null, timeZone: string = SERVER_TIME_ZONE): string {
  if (!isoTime) return '';
  const at = new Date(isoTime);
  if (Number.isNaN(at.getTime())) return '';
  const { hour: hour24, minute } = readDateParts(at, timeZone);
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${hour24 < 12 ? 'AM' : 'PM'}`;
}
