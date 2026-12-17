import type { LocalDay } from '@/features/study/studyTypes';
import { MAX_RECENT_INSPIRATIONS } from '@/features/preferences/preferenceParsing';
import type { InspirationPrefs } from '@/features/preferences/preferenceTypes';
import { isCycleComplete } from './pickInspiration';
import type { InspirationEntry } from './inspirationTypes';

/**
 * The bookkeeping after a quote is picked: the Manila day, and the quote's id at the front of the history
 * (newest first). When the quote starts a new cycle (every quote had been shown) the history starts over with it.
 */
export function rememberInspiration(prefs: InspirationPrefs, entryId: string, today: LocalDay, entries: readonly InspirationEntry[]): InspirationPrefs {
  const earlier = isCycleComplete(entries, prefs.recentIds) ? [] : prefs.recentIds.filter((id) => id !== entryId);
  return { ...prefs, lastShownDay: today, recentIds: [entryId, ...earlier].slice(0, MAX_RECENT_INSPIRATIONS) };
}
