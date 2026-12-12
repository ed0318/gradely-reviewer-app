import { useCallback, useEffect, useRef, useState } from 'react';
import type { ExamListItem } from '@/db/repositories/exams';
import { STALE, useQueryObserver, type FeedData, type Updater } from '@/lib/query';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { examsQueryKeys } from '../examsQueryKeys';
import { readExamsPage } from '../queries';

/** Exams read for a scroll, newest made first (the repository's own order). */
export const EXAMS_PAGE_SIZE = 10;
/** Exams read at a time while a search, a segment or an order that needs every exam is filling: fewer, bigger reads. */
export const EXAMS_FILL_PAGE_SIZE = 50;

type Pages = {
  status: 'loading' | 'ready' | 'error';
  rows: ExamListItem[];
  /** A short page has come back, so nothing more is on the phone. */
  isComplete: boolean;
  /** A page is being read for the end of the list or for a fill. */
  isLoadingMore: boolean;
  /** Ticks on every read that lands, so a caller waiting on "the rows changed" sees a read that found nothing new too. */
  version: number;
};

const FIRST_READ: Pages = { status: 'loading', rows: [], isComplete: false, isLoadingMore: false, version: 0 };

/**
 * The exams on the phone, a page of 10 at a time (`['exams','list']`). The first page is read when the tab opens. After
 * that it is read again only when an exam change marks it stale (at once when in front, else when the tab is back in
 * front) or on Try again: rows 0 up to what is already loaded, in one call, replaced in place, so the scroll position
 * and the loaded count survive. A delete shows with no read (`updateQueryData`). `loadMore` reads the next page, one at
 * a time. A page read for rows that a re-read has since replaced is dropped, never appended. The fill pages (50 rows,
 * and the "one more to prove it is complete" read) are not what `usePagedQuery` reads, so this keeps its own loop.
 */
export function useExamPages() {
  const isMountedRef = useIsMountedRef();
  const [pages, setPages] = useState<Pages>(FIRST_READ);
  /** Bumped to read again: a stale mark, or Try again. */
  const [readVersion, setReadVersion] = useState(0);
  const [failedVersion, setFailedVersion] = useState<number | null>(null);
  // What the async callbacks need without being rebuilt: the rows so far, and where a re-read is.
  const rowsRef = useRef<ExamListItem[]>([]);
  const versionRef = useRef(0);
  const generationRef = useRef(0);
  const isRereadingRef = useRef(false);
  const isCompleteRef = useRef(false);
  const inFlightRef = useRef<Promise<void> | null>(null);

  const commit = useCallback((rows: ExamListItem[], isComplete: boolean) => {
    rowsRef.current = rows;
    isCompleteRef.current = isComplete;
    versionRef.current += 1;
    setPages({ status: 'ready', rows, isComplete, isLoadingMore: false, version: versionRef.current });
  }, []);

  const { readStarted } = useQueryObserver(examsQueryKeys.list, {
    reread: () => setReadVersion((count) => count + 1),
    update: (fn: Updater<unknown>) => {
      // Not before the first read, nor while a read or a page is out: the rows would move under it, so the caller marks the list stale.
      if (pages.status !== 'ready' || isRereadingRef.current || inFlightRef.current) return false;
      const held: FeedData<ExamListItem> = { rows: rowsRef.current, hasMore: !isCompleteRef.current };
      const next = (fn as Updater<FeedData<ExamListItem>>)(held, examsQueryKeys.list);
      if (next === STALE) return false;
      if (next !== held) commit(next.rows, !next.hasMore);
      return true;
    },
  });

  useEffect(() => {
    let isActive = true;
    readStarted();
    generationRef.current += 1;
    isRereadingRef.current = true;
    inFlightRef.current = null;
    // One more than is loaded once everything was, so an unchanged phone still proves it is complete (a full page proves nothing).
    const limit = Math.max(EXAMS_PAGE_SIZE, rowsRef.current.length + (isCompleteRef.current ? 1 : 0));
    readExamsPage({ limit, offset: 0 })
      .then((rows) => {
        if (!isActive) return;
        isRereadingRef.current = false;
        commit(rows, rows.length < limit);
      })
      .catch((error: unknown) => {
        console.warn('[reviewer] exams not read', error);
        if (!isActive) return;
        isRereadingRef.current = false;
        versionRef.current += 1;
        // Rows already on screen stay; only a first read with nothing to show is an error.
        setPages((previous) => ({ ...previous, status: previous.rows.length > 0 ? previous.status : 'error', isLoadingMore: false, version: versionRef.current }));
      });
    return () => {
      isActive = false;
    };
    // The triggers are `readVersion` (stale, Try again); `commit` and `readStarted` never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readVersion]);

  /** Reads the next `pageSize` exams, one read at a time: a call made while one is out joins it. */
  const loadMore = useCallback(
    (pageSize: number = EXAMS_PAGE_SIZE): Promise<void> => {
      if (inFlightRef.current) return inFlightRef.current;
      if (isRereadingRef.current || isCompleteRef.current) return Promise.resolve();
      const generation = generationRef.current;
      // Let go of the slot before the rows are committed: the commit asks for the next page at once, and must not be handed this one.
      const release = () => {
        if (generation === generationRef.current) inFlightRef.current = null;
      };
      setPages((previous) => ({ ...previous, isLoadingMore: true }));
      const run: Promise<void> = (async () => {
        try {
          const more = await readExamsPage({ limit: pageSize, offset: rowsRef.current.length });
          release();
          if (!isMountedRef.current || generation !== generationRef.current) return;
          commit([...rowsRef.current, ...more], more.length < pageSize);
        } catch (error) {
          release();
          console.warn('[reviewer] more exams not read', error);
          if (!isMountedRef.current || generation !== generationRef.current) return;
          setFailedVersion(versionRef.current);
          setPages((previous) => ({ ...previous, isLoadingMore: false }));
        }
      })();
      inFlightRef.current = run;
      return run;
    },
    [commit, isMountedRef],
  );

  const retry = useCallback(() => {
    rowsRef.current = [];
    isCompleteRef.current = false;
    setFailedVersion(null);
    setPages(FIRST_READ);
    setReadVersion((count) => count + 1);
  }, []);
  const retryPage = useCallback(() => setFailedVersion(null), []);

  return {
    status: pages.status,
    rows: pages.rows,
    isComplete: pages.isComplete,
    isLoadingMore: pages.isLoadingMore,
    version: pages.version,
    /** The last page asked for could not be read. A new read of the rows starts afresh. */
    hasPageFailed: failedVersion === pages.version,
    loadMore,
    retry,
    retryPage,
  };
}
