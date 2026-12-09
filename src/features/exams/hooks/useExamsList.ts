import { useCallback, useEffect, useMemo, useState } from 'react';
import { arrangeExams, needsEveryExam, type ExamSort, type ExamStatusFilter } from '../examListView';
import { describeExamCount } from '../examListText';
import { EXAMS_FILL_PAGE_SIZE, useExamPages } from './useExamPages';
import { useLastTakenDates } from './useLastTakenDates';

/**
 * The Exams tab: every exam on the phone, searched by name, narrowed by status and put in one of three orders.
 * The default view (newest made, All, no search) pages as the student scrolls, 10 at a time. Anything else needs every
 * row to be right, so while it is on the hook reads the next page (50 rows a read, not 10), one at a time, until a short page comes back; the
 * rows show as they arrive and the view never says "no matches" while it is still reading. The search, the
 * segment and the order are kept while the tab stays open. Typing never reads: the search runs in memory.
 */
export function useExamsList() {
  const pages = useExamPages();
  const [searchText, setSearchText] = useState('');
  const [sort, setSort] = useState<ExamSort>('newestMade');
  const [status, setStatus] = useState<ExamStatusFilter>('all');
  const searchTerm = searchText.trim();
  const lastTaken = useLastTakenDates(sort === 'lastTaken');
  // Last taken has no order until its dates have been read.
  const isWaitingForDates = sort === 'lastTaken' && lastTaken.byExamId === null && !lastTaken.hasFailed;
  const lastTakenById = sort === 'lastTaken' ? lastTaken.byExamId : null;

  const exams = useMemo(
    () => (isWaitingForDates ? [] : arrangeExams(pages.rows, { searchTerm, status, sort, lastTakenById })),
    [pages.rows, searchTerm, status, sort, lastTakenById, isWaitingForDates],
  );

  const needsEvery = needsEveryExam({ searchTerm, status, sort });
  const hasFillFailed = pages.hasPageFailed || (sort === 'lastTaken' && lastTaken.hasFailed);
  const isReady = pages.status === 'ready';
  const shouldFill = isReady && needsEvery && !pages.isComplete && !pages.hasPageFailed;
  const isFilling = (shouldFill || isWaitingForDates) && !hasFillFailed;

  const { loadMore, version } = pages;
  // The fill: each page that lands changes `version`, which asks for the next. It starts no timer or listener of its
  // own, and `loadMore` drops its result if the screen has gone, so there is nothing to clean up.
  useEffect(() => {
    if (shouldFill) void loadMore(EXAMS_FILL_PAGE_SIZE);
  }, [shouldFill, loadMore, version]);

  const { retryPage } = pages;
  const { retry: retryDates } = lastTaken;
  const retryFill = useCallback(() => {
    retryPage();
    retryDates();
    // The default view has no fill to restart, so the failed scroll page is read again here.
    if (!needsEvery) void loadMore();
  }, [needsEvery, retryPage, retryDates, loadMore]);
  const loadMoreOnScroll = useCallback(() => {
    void loadMore();
  }, [loadMore]);

  const count = describeExamCount({ shown: exams.length, loaded: pages.rows.length, isComplete: pages.isComplete, isNarrowed: searchTerm !== '' || status !== 'all' });
  return {
    status: pages.status,
    retry: pages.retry,
    exams,
    searchText,
    searchTerm,
    sort,
    statusFilter: status,
    setSearchText,
    setSort,
    setStatusFilter: setStatus,
    /** Dates for the rows under Last taken; null under the other orders. */
    lastTakenById,
    /** No exam on the phone at all, as against a search or a segment that matched nothing. */
    hasNoExams: isReady && pages.rows.length === 0,
    isFilling,
    /** A page is being read, for a fill or for the end of the list: the footer says "Loading more exams". */
    isLoadingMore: pages.isLoadingMore && !hasFillFailed,
    hasFillFailed,
    retryFill,
    /** The scroll reached the end: the default view reads its next page. The other views are already filling. */
    loadMoreOnScroll,
    countText: count.text,
    countSpokenText: count.spoken,
    /** Quiet while pages arrive, so a screen reader hears the count once it settles. */
    isCountAnnounced: !isFilling && !pages.isLoadingMore,
  };
}
