import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useWhenChanged } from '@/lib/query';
import { useDebouncedValue } from '@/state/useDebouncedValue';
import { buildHistoryRow, describeHistoryCount, describeServerPaging, type HistoryRow } from '../historyRows';
import type { HistorySort } from '../pointsQueryKeys';
import { logAction } from '@/devLog/actionLog';
import { usePointsHistoryQuery } from './usePointsHistoryQuery';

export type { HistorySort } from '../pointsQueryKeys';
export type { HistoryStatus } from './usePointsHistoryQuery';

const SEARCH_DELAY_MS = 350;

/**
 * Points history, one server page at a time: the page, the sort and the
 * exam-name filter all go to the server (`GET /points/transactions`), and a
 * request still running when any of them changes (or the screen closes) is
 * aborted and its answer ignored. Coming back to the screen reloads only when
 * the balance changed since the page loaded (a purchase or a charge in between).
 */
export function usePointsHistory() {
  const [pageNumber, setPageNumber] = useState(1);
  const [sort, setSort] = useState<HistorySort>('newest');
  const [searchText, setSearchText] = useState('');
  const search = useDebouncedValue(searchText.trim(), SEARCH_DELAY_MS);
  // A new filter or order starts again at the first page, worked out in the render that sees it: an effect would
  // draw once more with the old page number and ask the server for that page of the new order first.
  useWhenChanged([sort, search], () => setPageNumber(1));
  const lastQueryRef = useRef({ sort, search });
  useEffect(() => {
    if (lastQueryRef.current.sort === sort && lastQueryRef.current.search === search) return;
    const previous = lastQueryRef.current;
    lastQueryRef.current = { sort, search };
    if (previous.sort !== sort) logAction(`History › Sort ${sort}`);
    if (previous.search !== search) logAction('History › Search', { isFilterOn: search.length > 0 });
  }, [sort, search]);

  const { status, page, isFetching, isRefreshing, retryPhase, retry, refresh } = usePointsHistoryQuery({ page: pageNumber, sort, search });
  const pagination = page?.pagination ?? null;
  const rows = useMemo<HistoryRow[]>(() => (page ? page.transactions.map((transaction) => buildHistoryRow(transaction, page.loadedAt)) : []), [page]);
  const paging = useMemo(() => describeServerPaging(pagination), [pagination]);
  const isFiltered = search.length > 0;

  return {
    status,
    rows,
    paging,
    isRefreshing,
    /** A page, order or filter was asked for and has not arrived yet: the rows shown are the previous ones. */
    isFetching,
    sort,
    searchText,
    isFiltered,
    searchTerm: search,
    countText: describeHistoryCount(pagination?.total ?? 0, isFiltered),
    isEmpty: status === 'ready' && rows.length === 0,
    setSort,
    setSearchText,
    goToPrevious: useCallback(() => {
      logAction('History › Previous page');
      setPageNumber((current) => Math.max(1, current - 1));
    }, []),
    goToNext: useCallback(() => {
      logAction('History › Next page');
      setPageNumber((current) => current + 1);
    }, []),
    retryPhase,
    retry,
    refresh,
  };
}
