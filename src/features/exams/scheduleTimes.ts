import { manilaEpoch, manilaParts, manilaWallClockDate } from '@/lib/manilaDay';

/**
 * The schedule's date, time and reminder. Times are epoch milliseconds, real
 * instants; the pickers show and hand back Manila's wall clock in the fields of
 * a `Date` (see `manilaWallClockDate`), whatever zone the phone is in.
 */

const MINUTE_MS = 60_000;

/** The chosen Manila day with the chosen Manila clock time, seconds cleared. */
export function composeScheduledAt(day: Date, clockTime: Date): number {
  return manilaEpoch(day.getFullYear(), day.getMonth() + 1, day.getDate(), clockTime.getHours(), clockTime.getMinutes());
}

/** Minutes before, typed: digits only, up to 4. Null for an empty box (no reminder). */
export function parseRemindMinutes(text: string): number | null {
  const digits = text.replace(/\D/g, '').slice(0, 4);
  return digits === '' ? null : Number.parseInt(digits, 10);
}

/** When the reminder should ring, or null when it asks for none or would already be past. */
export function computeReminderAt(scheduledAt: number, remindMinutesBefore: number | null, now: number): number | null {
  if (remindMinutesBefore === null) return null;
  const reminderAt = scheduledAt - remindMinutesBefore * MINUTE_MS;
  return reminderAt > now ? reminderAt : null;
}

export function isScheduleInPast(scheduledAt: number, now: number): boolean {
  return scheduledAt <= now;
}

/** Tonight at 7 PM in Manila, or tomorrow's if that is within the hour: where the schedule fields start. */
export function buildDefaultSchedule(nowMs: number): { day: Date; clockTime: Date } {
  const { year, month, day } = manilaParts(nowMs);
  let eveningMs = manilaEpoch(year, month, day, 19, 0);
  if (eveningMs <= nowMs + 60 * MINUTE_MS) eveningMs = manilaEpoch(year, month, day + 1, 19, 0);
  const evening = manilaWallClockDate(eveningMs);
  return { day: evening, clockTime: new Date(evening) };
}

/** The earliest day the date field offers: today in Manila, as the field's own `Date`. */
export function buildEarliestScheduleDay(nowMs: number): Date {
  return manilaWallClockDate(nowMs);
}

