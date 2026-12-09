import { useCallback, useMemo, useState } from 'react';
import { ATTEMPTS_PAGE_SIZE, describePaging, type PagingSummary } from '@/lib/paging';
import type { HistoryRow } from '../examDetailView';

/** The finished attempts ten to a page, in memory: the whole list is already read, so a page is a slice. */
export function useAttemptsPaging(rows: readonly HistoryRow[]) {
  const [requestedPageIndex, setRequestedPageIndex] = useState(0);
  const paging: PagingSummary = useMemo(() => describePaging(rows.length, requestedPageIndex), [rows.length, requestedPageIndex]);
  const pageRows = useMemo(() => rows.slice(paging.offset, paging.offset + ATTEMPTS_PAGE_SIZE), [rows, paging]);
  const goToPreviousPage = useCallback(() => setRequestedPageIndex(Math.max(0, paging.pageIndex - 1)), [paging.pageIndex]);
  const goToNextPage = useCallback(() => setRequestedPageIndex(paging.pageIndex + 1), [paging.pageIndex]);
  return { paging, pageRows, goToPreviousPage, goToNextPage };
}
