import { manilaEpoch, manilaParts } from '@/lib/manilaDay';
import { phoneTimeFor, serverNow } from '@/lib/serverClock';

/**
 * Local notifications ring on the phone's own clock and in the phone's own
 * zone. A reminder the student set for Manila's 7:00 PM must ring at the real
 * Manila 7:00 PM whatever the phone says, so what is handed to the phone is the
 * phone's own reading of that real instant (`phoneTimeFor`). Pure, so tested.
 */

/** A clock time on Manila's wall, as the daily reminder stores it. */
export type ReminderClock = { hour: number; minute: number };

const MINUTE_MS = 60_000;

/** How far apart two readings of the phone's skew may be before a reminder is held at the wrong time. */
export const STALE_SKEW_MS = 60_000;

/** The instant of the next Manila occurrence of a clock time, strictly after `nowMs`. */
function nextOccurrence(time: ReminderClock, nowMs: number): number {
  const { year, month, day } = manilaParts(nowMs);
  const today = manilaEpoch(year, month, day, time.hour, time.minute);
  return today > nowMs ? today : manilaEpoch(year, month, day + 1, time.hour, time.minute);
}

/**
 * The hour and minute the phone's own clock will read at the next real Manila
 * occurrence of `time`, in the phone's own zone: what a repeating daily trigger
 * must be given to ring at Manila's time every day.
 */
export function toPhoneReminderClock(time: ReminderClock, nowMs: number = serverNow()): ReminderClock {
  // To the nearest minute: the skew is measured to within a second or so, which must not turn 6:00 into 5:59 (and back, each time it is read).
  const phoneAt = new Date(Math.round(phoneTimeFor(nextOccurrence(time, nowMs)) / MINUTE_MS) * MINUTE_MS);
  return { hour: phoneAt.getHours(), minute: phoneAt.getMinutes() };
}

/** The date a one-off reminder is handed to the phone at, for the real instant `fireAt`. */
export function toPhoneReminderDate(fireAt: number): Date {
  return new Date(phoneTimeFor(fireAt));
}
