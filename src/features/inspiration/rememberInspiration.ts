import { MAX_RECENT_INSPIRATIONS } from '@/features/preferences/preferenceParsing';
import type { InspirationPrefs } from '@/features/preferences/preferenceTypes';
import { toManilaDay } from '@/features/study/studyCalendar';
import { isCurrentQuote, isCycleComplete } from './pickInspiration';
import type { InspirationEntry } from './inspirationTypes';

/**
 * The bookkeeping after a quote is shown at `now` (the server clock).
 *
 * A new quote goes at the front of the history (newest first), starts its 12 hours (`quoteShownAt`) and notes the
 * Manila day; when it starts a new cycle (every quote had been shown) the history starts over with it.
 *
 * A repeat show of the current quote changes nothing, except the Manila day when that has moved on: the same prefs
 * object comes back when there is nothing to save.
 */
export function rememberInspiration(prefs: InspirationPrefs, entryId: string, now: number, entries: readonly InspirationEntry[]): InspirationPrefs {
  const today = toManilaDay(now);
  if (prefs.recentIds[0] === entryId && isCurrentQuote(prefs, now)) return prefs.lastShownDay === today ? prefs : { ...prefs, lastShownDay: today };
  const earlier = isCycleComplete(entries, prefs.recentIds) ? [] : prefs.recentIds.filter((id) => id !== entryId);
  return { ...prefs, lastShownDay: today, quoteShownAt: now, recentIds: [entryId, ...earlier].slice(0, MAX_RECENT_INSPIRATIONS) };
}
