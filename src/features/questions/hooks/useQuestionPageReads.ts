import { useCallback, useEffect, useMemo, useRef } from 'react';
import { updateQueryData, useLocalQuery } from '@/lib/query';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { describeFeedShape, pageAppendedToFeed } from '../cache';
import { questionsListKey, readQuestionFeed, readQuestionPage, type QuestionFeed } from '../queries';
import { FIRST_LOAD, QUESTIONS_PAGE_SIZE, type LoadMoreResult, type TopicQuestionsState } from './topicQuestionsState';

type Reread = Exclude<LoadMoreResult, 'loaded'>;
type PageRead = { promise: Promise<LoadMoreResult>; shape: string };

/**
 * Reads the topic's questions: the first page when the screen opens or the search changes (and again only when a save
 * marks the list stale), and the next page on `loadMore`. A re-read keeps as many rows as were showing. A page read
 * for rows that a re-read, a delete, an Undo or an add has since moved is dropped, never appended.
 */
export function useQuestionPageReads({ topicId, search }: { topicId: string; search: string }) {
  const isMountedRef = useIsMountedRef();
  const queryKey = questionsListKey(topicId, search);
  // Counts the reads of the first page: a page asked for before the latest one belongs to rows that read replaced.
  const readCountRef = useRef(0);
  const isRereadingRef = useRef(false);
  const lastReadKeyRef = useRef<string | null>(null);
  // The latest re-read's outcome, kept after it lands: a `loadMore` it made skip reports it ('failed' keeps the fill from stalling).
  const rereadRef = useRef<Promise<Reread>>(Promise.resolve('skipped'));
  // The page being read, shared by every caller until it lands, so a second call waits for it instead of reading again.
  const pageInFlightRef = useRef<PageRead | null>(null);
  const heldRef = useRef<QuestionFeed | undefined>(undefined);

  const query = useLocalQuery<QuestionFeed>({
    queryKey,
    queryFn: (signal) => {
      const mine = (readCountRef.current += 1);
      const keyText = JSON.stringify(queryKey);
      // The same list read again keeps every row held in view; a new search starts from its first page.
      const limit = lastReadKeyRef.current === keyText ? Math.max(QUESTIONS_PAGE_SIZE, heldRef.current?.rows.length ?? 0) : QUESTIONS_PAGE_SIZE;
      lastReadKeyRef.current = keyText;
      isRereadingRef.current = true;
      pageInFlightRef.current = null;
      const read = readQuestionFeed(topicId, search, limit, signal);
      const end = (outcome: Reread): Reread => {
        if (readCountRef.current === mine) isRereadingRef.current = false;
        return outcome;
      };
      rereadRef.current = read.then(() => end('skipped'), () => end('failed'));
      return read;
    },
  });
  const { data, error, isFetching, refetch } = query;
  useEffect(() => {
    heldRef.current = data;
  });

  const state = useMemo<TopicQuestionsState>(() => {
    if (data) return { status: 'ready', rows: data.rows, counts: data.counts, totalCount: data.totalCount, hasMore: data.hasMore };
    return { ...FIRST_LOAD, status: error !== null && !isFetching ? 'error' : 'loading' };
  }, [data, error, isFetching]);

  /** Reads the next `pageSize` questions, one read at a time: a call made while one is out joins it. */
  const loadMore = useCallback(
    (pageSize: number = QUESTIONS_PAGE_SIZE): Promise<LoadMoreResult> => {
      const feed = heldRef.current;
      const inFlight = pageInFlightRef.current;
      if (feed && inFlight && inFlight.shape === describeFeedShape(feed)) return inFlight.promise;
      if (isRereadingRef.current) return rereadRef.current;
      if (!feed?.hasMore) return Promise.resolve('skipped');
      const mine = readCountRef.current;
      const shape = describeFeedShape(feed);
      // Not current: closed (nothing to say) or replaced by a re-read, whose outcome is the answer.
      const skipForReread = (): Promise<LoadMoreResult> => (isMountedRef.current ? rereadRef.current : Promise.resolve('skipped'));
      const finish = () => {
        if (pageInFlightRef.current?.promise === promise) pageInFlightRef.current = null;
      };
      const promise: Promise<LoadMoreResult> = (async () => {
        try {
          const page = await readQuestionPage(topicId, search, feed.rows.length, pageSize);
          finish();
          if (!isMountedRef.current || readCountRef.current !== mine) return skipForReread();
          let isAppended = false;
          updateQueryData<QuestionFeed>(
            queryKey,
            pageAppendedToFeed(shape, page, pageSize, (appended) => {
              isAppended = true;
              // The held copy follows now, not at the next commit: a re-read in this same commit keeps every row shown.
              heldRef.current = appended;
            }),
          );
          return isAppended ? 'loaded' : skipForReread();
        } catch (failure) {
          finish();
          console.warn('[reviewer] more questions not read', failure);
          return isMountedRef.current && readCountRef.current === mine ? 'failed' : skipForReread();
        }
      })();
      pageInFlightRef.current = { promise, shape };
      return promise;
    },
    // The key is the topic and the search; everything else is read from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [topicId, search, isMountedRef],
  );

  return { state, loadMore, retry: refetch };
}
