import type { QueryKey } from '@/lib/query';
import type { WeakSpotsJudgedItem, WeakSpotsWindowAttempt } from '@/db/repositories/narrowReadRecords';
import { loadWeakSpotsItems, loadWeakSpotsMenu, loadWeakSpotsWindow } from './actions';
import { buildWeakSpots, type AttemptContent, type WeakSpots } from './weakSpots';
import { ALL_TOPICS, buildTopicOptions, isChoiceAvailable, type TopicFilterOptions } from './weakSpotsTopicFilter';

/** `['progress', 'weakSpots', { choice }]`: the topic filter's choice is an input of the read, so each choice is its own query. */
export const weakSpotsKey = (choice: string): QueryKey => ['progress', 'weakSpots', { choice }];

/** What one read found: the numbers for `choice`, or null when that choice's topic is gone (nothing was read for it). */
export type WeakSpotsAnswer = { choice: string; weakSpots: WeakSpots | null };

/**
 * What the reads of one screen hold between calls: the topic menu, the items of each attempt read so far, and the
 * choice the last read was for. A change of choice alone reuses all of it; any other read starts it afresh.
 */
export type WeakSpotsReads = {
  menu: TopicFilterOptions | null;
  /** True from the start of a read of a new menu until it lands: a menu not yet replaced must not be reused. */
  isReadingMenu: boolean;
  /** Each attempt's judged items by attempt id. An attempt with none is held as an empty list, so it is not read again. */
  items: Map<string, WeakSpotsJudgedItem[]>;
  lastChoice: string | null;
};

export const startWeakSpotsReads = (): WeakSpotsReads => ({ menu: null, isReadingMenu: false, items: new Map(), lastChoice: null });

export type WeakSpotsListeners = {
  /** The menu's options, as soon as the menu is read (before the window), so a failed window read still has them. */
  onOptions: (options: TopicFilterOptions) => void;
  /** The choice's topic is gone: the caller puts the choice back on All topics, which reads again. */
  onChoiceGone: (options: TopicFilterOptions) => void;
};

/** The items of a window, reading only the attempts the cache does not hold, in one query. */
async function readWindowContent(attemptWindow: readonly WeakSpotsWindowAttempt[], cache: Map<string, WeakSpotsJudgedItem[]>, signal: AbortSignal): Promise<AttemptContent[]> {
  const missingIds = attemptWindow.filter((attempt) => !cache.has(attempt.id)).map((attempt) => attempt.id);
  if (missingIds.length > 0) {
    const read = await loadWeakSpotsItems(missingIds);
    if (signal.aborted) return [];
    for (const id of missingIds) cache.set(id, []);
    for (const item of read) cache.get(item.attemptId)?.push(item);
  }
  return attemptWindow.map((attempt) => ({ attempt, items: cache.get(attempt.id) ?? [] }));
}

/**
 * The query function: the topic menu (unless only the choice moved since it was read), then the choice's window of
 * attempts and its items. Reads only the attempts the cache lacks. When the choice's topic is gone it reads no
 * window, says so through `onChoiceGone` and answers with no numbers.
 */
export async function readWeakSpots(reads: WeakSpotsReads, choice: string, signal: AbortSignal, listeners: WeakSpotsListeners): Promise<WeakSpotsAnswer> {
  const reused = reads.menu !== null && !reads.isReadingMenu && reads.lastChoice !== null && reads.lastChoice !== choice ? reads.menu : null;
  reads.lastChoice = choice;
  let options = reused;
  if (options === null) {
    reads.isReadingMenu = true;
    const fresh = buildTopicOptions(await loadWeakSpotsMenu());
    if (signal.aborted) return { choice, weakSpots: null };
    options = fresh;
    reads.menu = fresh;
    reads.isReadingMenu = false;
    reads.items = new Map();
    listeners.onOptions(fresh);
  }
  if (!isChoiceAvailable(options, choice)) {
    listeners.onChoiceGone(options);
    return { choice, weakSpots: null };
  }
  const attemptWindow = await loadWeakSpotsWindow(choice === ALL_TOPICS ? null : choice);
  if (signal.aborted) return { choice, weakSpots: null };
  const contents = await readWindowContent(attemptWindow, reads.items, signal);
  return { choice, weakSpots: signal.aborted ? null : buildWeakSpots(contents) };
}
