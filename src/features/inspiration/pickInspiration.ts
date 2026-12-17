import type { LocalDay } from '@/features/study/studyTypes';
import type { InspirationPrefs } from '@/features/preferences/preferenceTypes';
import type { InspirationEntry } from './inspirationTypes';

/** Whether every quote is in the history: the cycle is complete and the next pick starts a new one. */
export function isCycleComplete(entries: readonly InspirationEntry[], recentIds: readonly string[]): boolean {
  const seen = new Set(recentIds);
  return entries.every((entry) => seen.has(entry.id));
}

/**
 * The quote for this Manila day. The same day gives the same quote: when the history says a quote was already
 * shown today, that one comes back. Otherwise a random quote not yet shown in this cycle (a cycle is every quote
 * once); when all have been shown, a new cycle begins with any quote except the one shown last.
 * `random` returns a number from 0 up to, not including, 1 (`Math.random`); a test passes its own. A missing,
 * corrupt or stale history (ids no longer bundled) only means fewer quotes are ruled out.
 */
export function pickInspiration(entries: readonly InspirationEntry[], prefs: InspirationPrefs, today: LocalDay, random: () => number): InspirationEntry {
  if (entries.length === 0) throw new RangeError('There is no inspiration to pick from.');
  const lastShownId = prefs.recentIds[0];
  if (prefs.lastShownDay === today) {
    const shownToday = entries.find((entry) => entry.id === lastShownId);
    if (shownToday) return shownToday;
  }

  const seen = new Set(prefs.recentIds);
  const fresh = entries.filter((entry) => !seen.has(entry.id));
  const pool = fresh.length > 0 ? fresh : entries.filter((entry) => entry.id !== lastShownId);
  const choices = pool.length > 0 ? pool : entries;
  return choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))];
}
