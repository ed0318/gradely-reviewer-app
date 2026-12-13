import { useCallback, useEffect, useRef, useState } from 'react';
import { useIsFocused } from 'expo-router';
import { listPointTransactions } from '@/api/points';
import { notePointEvents } from '@/features/notices/pointNotices';
import { serverNow } from '@/lib/serverClock';
import { useServerQuery } from '@/lib/query';
import { usePoints } from '@/state/PointsProvider';
import { hasBalanceChangedSince } from '../balanceFreshness';
import { pointsQueryKeys, type HistoryPage, type HistorySort } from '../pointsQueryKeys';
import { retryPhaseAfterAnswer, type RetryPhase } from '../retryPhase';

export type HistoryStatus = 'loading' | 'ready' | 'offline' | 'error';

/**
 * The server read behind Points history: one `GET /points/transactions` for
 * each open, page, sort and search, and for each Try again or pull to refresh.
 * Coming back to the screen reads again only when the balance is not what it
 * was when the last page was asked for (a purchase or a charge in between).
 * A failed read keeps the rows held; the status says why they are not shown.
 * Each answer is also handed to Notifications (`notePointEvents`), which logs and rings new transfers.
 */
export function usePointsHistoryQuery(params: { page: number; sort: HistorySort; search: string }) {
  // Read through refs: a balance change must not itself reload; only coming back to the screen may.
  const { balanceUnits } = usePoints();
  const balanceNowRef = useRef(balanceUnits);
  const balanceWhenAskedRef = useRef(balanceUnits);
  useEffect(() => {
    balanceNowRef.current = balanceUnits;
  });
  // Whether this screen is in front, read when an answer lands (not when it was asked for).
  const isFocused = useIsFocused();
  const isFocusedRef = useRef(isFocused);
  useEffect(() => {
    isFocusedRef.current = isFocused;
  });
  const [retryPhase, setRetryPhase] = useState<RetryPhase>('idle');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const query = useServerQuery<HistoryPage>({
    queryKey: pointsQueryKeys.history(params),
    queryFn: async (signal) => {
      balanceWhenAskedRef.current = balanceNowRef.current;
      const answer = await listPointTransactions({ ...params, signal });
      // Every answer feeds Notifications (a received transfer is found here); it never delays or fails the screen.
      notePointEvents(answer.transactions, {
        isOnShowingScreen: isFocusedRef.current,
        isHistoryEmpty: params.search.trim() === '' && answer.pagination?.total === 0,
      }).catch((error: unknown) => console.warn('[reviewer] points updates not noted', error));
      return { transactions: answer.transactions, pagination: answer.pagination, loadedAt: new Date(serverNow()) };
    },
    rereadOnFocus: () => hasBalanceChangedSince(balanceWhenAskedRef.current, balanceNowRef.current),
    onAnswer: (didSucceed) => {
      setRetryPhase((phase) => retryPhaseAfterAnswer(phase, didSucceed));
      setIsRefreshing(false);
    },
  });

  const { refetch } = query;
  // The offline / error panel stays on screen while this runs (its button is busy): the status is not reset to loading.
  const retry = useCallback(() => {
    setRetryPhase('retrying');
    refetch();
  }, [refetch]);
  const refresh = useCallback(() => {
    setIsRefreshing(true);
    refetch();
  }, [refetch]);

  let status: HistoryStatus = 'ready';
  if (query.lastFailure !== null) status = query.lastFailure;
  else if (query.data === undefined) status = 'loading';
  return { status, page: query.data, isFetching: query.isFetching, isRefreshing, retryPhase, retry, refresh };
}
