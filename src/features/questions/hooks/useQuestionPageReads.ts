import { useCallback, useEffect, useRef, type MutableRefObject } from 'react';
import { useFocusEffect } from 'expo-router';
import { openDatabase } from '@/db/client';
import { countQuestionsByType, listQuestionsPage } from '@/db/repositories/questionList';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { useTopicsChangeVersion } from '@/features/topics/topicsChangeSignal';
import { sumCounts } from '../questionListRows';
import { QUESTIONS_PAGE_SIZE, type LoadMoreResult, type TopicQuestionsState } from './topicQuestionsState';

type Props = {
  topicId: string;
  search: string;
  /** Bumped by Try again: reads the first page afresh. */
  attempt: number;
  state: TopicQuestionsState;
  /** Replaces the state and the count of loaded rows together. */
  commit: (next: TopicQuestionsState) => void;
  loadedCountRef: MutableRefObject<number>;
};

/**
 * Reads the topic's questions: the first page again whenever the screen comes into view, the search
 * changes or topics change elsewhere, and the next page on `loadMore`. A page read for rows that a
 * re-read, a delete or an Undo has since replaced is dropped, never appended.
 */
export function useQuestionPageReads({ topicId, search, attempt, state, commit, loadedCountRef }: Props) {
  const changeVersion = useTopicsChangeVersion();
  const lastSearchRef = useRef(search);
  const isMountedRef = useIsMountedRef();
  // The rows as last drawn: a page that lands is added to these (any change to them since the read began has dropped the page).
  const latestStateRef = useRef(state);
  useEffect(() => {
    latestStateRef.current = state;
  });
  // The page being read, shared by every caller until it lands, so a second call waits for it instead of reading again.
  const inFlightRef = useRef<Promise<LoadMoreResult> | null>(null);
  // Bumped when a re-read starts or a row is added or removed: a page read for the rows it replaces is dropped.
  const readGenerationRef = useRef(0);
  const isRereadingRef = useRef(false);
  // The latest re-read's outcome, kept after it lands: a `loadMore` it made skip reports it ('failed' keeps the fill from stalling).
  const rereadRef = useRef<Promise<Exclude<LoadMoreResult, 'loaded'>>>(Promise.resolve('skipped'));

  // A delete or an Undo moves every later row by one: a page read before it carries the old numbers and the old offset, so it is dropped.
  // The fill (or the list) asks again from the corrected offset.
  const dropPageInFlight = useCallback(() => {
    readGenerationRef.current += 1;
    inFlightRef.current = null;
  }, []);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      readGenerationRef.current += 1;
      isRereadingRef.current = true;
      inFlightRef.current = null;
      // A new search starts from the top; coming back keeps as many rows as were showing.
      const isNewSearch = lastSearchRef.current !== search;
      lastSearchRef.current = search;
      const limit = isNewSearch ? QUESTIONS_PAGE_SIZE : Math.max(QUESTIONS_PAGE_SIZE, loadedCountRef.current);
      const reread = openDatabase()
        .then(async (database) => {
          const [rows, counts, allCounts] = await Promise.all([
            listQuestionsPage(database, topicId, { search, limit, offset: 0 }),
            countQuestionsByType(database, topicId, search),
            search.trim() === '' ? null : countQuestionsByType(database, topicId),
          ]);
          return { rows, counts, totalCount: sumCounts(allCounts ?? counts) };
        })
        .then(({ rows, counts, totalCount }): Exclude<LoadMoreResult, 'loaded'> => {
          if (!isActive) return 'skipped';
          isRereadingRef.current = false;
          commit({ status: 'ready', rows, counts, totalCount, hasMore: rows.length === limit });
          return 'skipped';
        })
        .catch((error: unknown): Exclude<LoadMoreResult, 'loaded'> => {
          console.warn('[reviewer] questions not read', error);
          if (!isActive) return 'skipped';
          isRereadingRef.current = false;
          const previous = latestStateRef.current;
          if (previous.status !== 'ready') commit({ ...previous, status: 'error' });
          return 'failed';
        });
      rereadRef.current = reread;
      return () => {
        isActive = false;
      };
      // `changeVersion` and `attempt` are the triggers: a change elsewhere, and Try again.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [topicId, search, changeVersion, attempt, commit]),
  );

  /** Reads the next `pageSize` questions, one read at a time: a call made while one is out joins it. */
  const loadMore = useCallback((pageSize: number = QUESTIONS_PAGE_SIZE): Promise<LoadMoreResult> => {
    if (inFlightRef.current) return inFlightRef.current;
    if (isRereadingRef.current) return rereadRef.current;
    if (!state.hasMore || state.status !== 'ready') return Promise.resolve('skipped');
    const generation = readGenerationRef.current;
    const isCurrent = () => isMountedRef.current && generation === readGenerationRef.current;
    // Not current: closed (nothing to say) or replaced by a re-read, whose outcome is the answer.
    const skipForReread = (): Promise<LoadMoreResult> => (isMountedRef.current ? rereadRef.current : Promise.resolve('skipped'));
    const finish = () => {
      if (inFlightRef.current === run) inFlightRef.current = null;
    };
    const run: Promise<LoadMoreResult> = (async () => {
      try {
        const database = await openDatabase();
        const more = await listQuestionsPage(database, topicId, { search, limit: pageSize, offset: loadedCountRef.current });
        finish();
        if (!isCurrent()) return skipForReread();
        const previous = latestStateRef.current;
        commit({ ...previous, rows: [...previous.rows, ...more], hasMore: more.length === pageSize });
        return 'loaded';
      } catch (error) {
        finish();
        console.warn('[reviewer] more questions not read', error);
        return isCurrent() ? 'failed' : skipForReread();
      }
    })();
    inFlightRef.current = run;
    return run;
  }, [topicId, search, state.hasMore, state.status, isMountedRef, loadedCountRef, commit]);

  return { loadMore, dropPageInFlight };
}
