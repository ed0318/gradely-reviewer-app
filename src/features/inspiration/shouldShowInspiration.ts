import { toManilaDay } from '@/features/study/studyCalendar';
import type { InspirationPrefs } from '@/features/preferences/preferenceTypes';
import type { InspirationOpen } from './inspirationTypes';

/** A return from the background counts as an open after this long away. */
export const RESUME_AFTER_MS = 30 * 60 * 1000;

/**
 * Whether this open of the app shows the card. `now` is the server clock (`serverNow()`), so the Manila day
 * never follows the phone's date or zone.
 *
 *  - Off, or the tour running (the tour wins): never.
 *  - A return from the background counts only after 30 minutes away.
 *  - At most once per Manila day: only the first open of the day.
 */
export function shouldShowInspiration(prefs: InspirationPrefs, open: InspirationOpen, now: number, isTourRunning: boolean): boolean {
  if (!prefs.isOn || isTourRunning) return false;
  if (open.kind === 'resume' && open.awayMs < RESUME_AFTER_MS) return false;
  return prefs.lastShownDay !== toManilaDay(now);
}
