import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useExamsChangeVersion } from '@/features/exams/examsChangeSignal';
import { loadWeakSpotsContent, loadWeakSpotsIndex } from '../actions';
import { buildWeakSpots, type AttemptContent, type WeakSpots } from '../weakSpots';
import { buildTopicOptions, isChoiceAvailable, selectWeakSpotsWindow, type IndexedAttempt, type TopicFilterOptions } from '../weakSpotsTopicFilter';

export type WeakSpotsState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; weakSpots: WeakSpots };

export type WeakSpotsRead = WeakSpotsState & {
  /** The menu's options. Null until the first index read is done; kept while a later read (Try again too) is out. */
  options: TopicFilterOptions | null;
  retry: () => void;
};

type ReadIndex = { key: string; index: IndexedAttempt[]; options: TopicFilterOptions };
type ReadContent = { choice: string; weakSpots: WeakSpots };
/** What each attempt of the current index asked and answered, by attempt id. */
type ContentCache = Map<string, AttemptContent>;

/** The content of a window, reading only the attempts the cache does not hold; what a stopped read did finish is kept. */
async function readWindowContent(attemptWindow: readonly IndexedAttempt[], cache: ContentCache, signal: AbortSignal): Promise<AttemptContent[]> {
  const missing = attemptWindow.filter((entry) => !cache.has(entry.attempt.id));
  if (missing.length > 0) for (const content of await loadWeakSpotsContent(missing, signal)) cache.set(content.attempt.id, content);
  return attemptWindow.flatMap((entry) => cache.get(entry.attempt.id) ?? []);
}

/**
 * Weak spots for a topic filter's choice. One read per focus, per change elsewhere and per Try again: the
 * attempt index (which gives the menu its options), then the content of the choice's window. A change of
 * choice alone keeps the index and reads only the content. Numbers are shown only for the choice they were read
 * for, so a change never shows the old topic's numbers under the new label; a refresh of the same choice keeps
 * its numbers meanwhile. Whatever is in flight is aborted by a newer read, by leaving the tab and by unmount,
 * and nothing it finds is set. Each attempt's content is kept for as long as its index is, so switching between
 * topics reads an attempt once; any new index read (focus, a change elsewhere, Try again) starts the cache afresh.
 * When a read finds the choice's topic gone it reads no content and calls
 * `onChoiceGone` with the fresh options: the caller puts the choice back on All topics, which reads again.
 */
export function useWeakSpots(choice: string, onChoiceGone: (options: TopicFilterOptions) => void): WeakSpotsRead {
  const changeVersion = useExamsChangeVersion();
  const [retryCount, setRetryCount] = useState(0);
  const [options, setOptions] = useState<TopicFilterOptions | null>(null);
  const [content, setContent] = useState<ReadContent | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const readIndex = useRef<ReadIndex | null>(null);
  const contentCache = useRef<ContentCache>(new Map());
  const lastChoice = useRef<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      const { signal } = controller;
      const key = `${changeVersion}:${retryCount}`;
      // Only the choice moved since the index was read: it is still right, so read the content alone.
      const reused = readIndex.current?.key === key && lastChoice.current !== choice ? readIndex.current : null;
      lastChoice.current = choice;
      setHasFailed(false);

      async function read() {
        let found = reused;
        if (found === null) {
          const index = await loadWeakSpotsIndex(signal);
          if (signal.aborted) return;
          found = { key, index, options: buildTopicOptions(index) };
          readIndex.current = found;
          contentCache.current = new Map();
          setOptions(found.options);
        }
        if (!isChoiceAvailable(found.options, choice)) {
          onChoiceGone(found.options);
          return;
        }
        const contents = await readWindowContent(selectWeakSpotsWindow(found.index, choice), contentCache.current, signal);
        if (!signal.aborted) setContent({ choice, weakSpots: buildWeakSpots(contents) });
      }

      read().catch((error: unknown) => {
        console.warn('[reviewer] weak spots not read', error);
        if (!signal.aborted) setHasFailed(true);
      });
      return () => controller.abort();
      // `changeVersion` and `retryCount` are the triggers: a change elsewhere, and Try again.
    }, [changeVersion, retryCount, choice, onChoiceGone]),
  );

  const retry = useCallback(() => {
    setHasFailed(false);
    setRetryCount((count) => count + 1);
  }, []);

  const isStale = options !== null && !isChoiceAvailable(options, choice);
  if (content !== null && content.choice === choice && !isStale) return { status: 'ready', weakSpots: content.weakSpots, options, retry };
  return { status: hasFailed ? 'error' : 'loading', options, retry };
}
