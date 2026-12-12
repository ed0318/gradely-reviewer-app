import type { QueryKey } from '@/lib/query';
import { loadWeakSpotsContent, loadWeakSpotsIndex } from './actions';
import { buildWeakSpots, type AttemptContent, type WeakSpots } from './weakSpots';
import { buildTopicOptions, isChoiceAvailable, selectWeakSpotsWindow, type IndexedAttempt, type TopicFilterOptions } from './weakSpotsTopicFilter';

/** `['progress', 'weakSpots', { choice }]`: the topic filter's choice is an input of the read, so each choice is its own query. */
export const weakSpotsKey = (choice: string): QueryKey => ['progress', 'weakSpots', { choice }];

/** What one read found: the numbers for `choice`, or null when that choice's topic is gone (nothing was read for it). */
export type WeakSpotsAnswer = { choice: string; weakSpots: WeakSpots | null };

/**
 * What the reads of one screen hold between calls: the attempt index, the content of each attempt of it, and the
 * choice the last read was for. A change of choice alone reuses all of it; any other read starts it afresh.
 */
export type WeakSpotsReads = {
  index: { entries: IndexedAttempt[]; options: TopicFilterOptions } | null;
  /** True from the start of a read of a new index until it lands: an index not yet replaced must not be reused. */
  isReadingIndex: boolean;
  content: Map<string, AttemptContent>;
  lastChoice: string | null;
};

export const startWeakSpotsReads = (): WeakSpotsReads => ({ index: null, isReadingIndex: false, content: new Map(), lastChoice: null });

export type WeakSpotsListeners = {
  /** The menu's options, as soon as an index is read (before the content), so a failed content read still has them. */
  onOptions: (options: TopicFilterOptions) => void;
  /** The choice's topic is gone: the caller puts the choice back on All topics, which reads again. */
  onChoiceGone: (options: TopicFilterOptions) => void;
};

/** The content of a window, reading only the attempts the cache does not hold; what a stopped read did finish is kept. */
async function readWindowContent(attemptWindow: readonly IndexedAttempt[], cache: Map<string, AttemptContent>, signal: AbortSignal): Promise<AttemptContent[]> {
  const missing = attemptWindow.filter((entry) => !cache.has(entry.attempt.id));
  if (missing.length > 0) for (const content of await loadWeakSpotsContent(missing, signal)) cache.set(content.attempt.id, content);
  return attemptWindow.flatMap((entry) => cache.get(entry.attempt.id) ?? []);
}

/**
 * The query function: the attempt index (unless only the choice moved since it was read), then the content of the
 * choice's window. Reads only the attempts the cache lacks. When the choice's topic is gone it reads no content,
 * says so through `onChoiceGone` and answers with no numbers.
 */
export async function readWeakSpots(reads: WeakSpotsReads, choice: string, signal: AbortSignal, listeners: WeakSpotsListeners): Promise<WeakSpotsAnswer> {
  const reused = reads.index !== null && !reads.isReadingIndex && reads.lastChoice !== null && reads.lastChoice !== choice ? reads.index : null;
  reads.lastChoice = choice;
  let found = reused;
  if (found === null) {
    reads.isReadingIndex = true;
    const entries = await loadWeakSpotsIndex(signal);
    if (signal.aborted) return { choice, weakSpots: null };
    found = { entries, options: buildTopicOptions(entries) };
    reads.index = found;
    reads.isReadingIndex = false;
    reads.content = new Map();
    listeners.onOptions(found.options);
  }
  if (!isChoiceAvailable(found.options, choice)) {
    listeners.onChoiceGone(found.options);
    return { choice, weakSpots: null };
  }
  const contents = await readWindowContent(selectWeakSpotsWindow(found.entries, choice), reads.content, signal);
  return { choice, weakSpots: signal.aborted ? null : buildWeakSpots(contents) };
}
