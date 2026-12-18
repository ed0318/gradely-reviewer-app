import type { InspirationPrefs } from '@/features/preferences/preferenceTypes';
import type { InspirationEntry } from './inspirationTypes';

/** A quote stays the current one for this long after it was first shown. */
export const QUOTE_LIFETIME_MS = 12 * 60 * 60 * 1000;

/** Whether every quote is in the history: the cycle is complete and the next pick starts a new one. */
export function isCycleComplete(entries: readonly InspirationEntry[], recentIds: readonly string[]): boolean {
  const seen = new Set(recentIds);
  return entries.every((entry) => seen.has(entry.id));
}

/**
 * Whether the quote first in the history is still the current one at `now` (the server clock): it was first shown
 * under 12 hours ago. A missing or odd `quoteShownAt` (an old file, or one set in the future) means there is none.
 */
export function isCurrentQuote(prefs: InspirationPrefs, now: number): boolean {
  if (prefs.quoteShownAt === null || prefs.recentIds.length === 0) return false;
  const elapsed = now - prefs.quoteShownAt;
  return elapsed >= 0 && elapsed < QUOTE_LIFETIME_MS;
}

/**
 * The quote for `now`. The current quote comes back for 12 hours after it was first shown, whatever the show
 * choice. After that, a random quote not yet shown in this cycle (a cycle is every quote once); when all have been
 * shown, a new cycle begins with any quote except the one shown last. `random` returns a number from 0 up to, not
 * including, 1 (`Math.random`); a test passes its own. A missing, corrupt or stale history (ids no longer bundled)
 * only means fewer quotes are ruled out.
 */
export function pickInspiration(entries: readonly InspirationEntry[], prefs: InspirationPrefs, now: number, random: () => number): InspirationEntry {
  if (entries.length === 0) throw new RangeError('There is no inspiration to pick from.');
  const lastShownId = prefs.recentIds[0];
  if (isCurrentQuote(prefs, now)) {
    const current = entries.find((entry) => entry.id === lastShownId);
    if (current) return current;
  }

  const seen = new Set(prefs.recentIds);
  const fresh = entries.filter((entry) => !seen.has(entry.id));
  const pool = fresh.length > 0 ? fresh : entries.filter((entry) => entry.id !== lastShownId);
  const choices = pool.length > 0 ? pool : entries;
  return choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))];
}
