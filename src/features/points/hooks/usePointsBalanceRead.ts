import { useCallback, useEffect, useRef, useState } from 'react';
import { useServerQuery } from '@/lib/query';
import { usePoints } from '@/state/PointsProvider';
import { shouldReadBalanceOnFocus } from '../balanceFreshness';
import { pointsQueryKeys, type BalanceRead } from '../pointsQueryKeys';
import { readServerBalance } from '../queries';
import type { AdStatusPhase } from './useAdStatus';
import { serverNow } from '@/lib/serverClock';

/**
 * The Points tab's read while Earn points is switched off: the balance and the
 * sendable amount from /me, so the ad status is never asked for. Opening the tab
 * and coming back to it read only when the held balance is over a minute old;
 * pull-to-refresh and Retry always read. Same shape as `useAdStatus` where the
 * tab uses it (`status` is always null), so the cached numbers keep showing
 * (`PointsProvider` is the kept copy) and a failed read never blanks them.
 */
export function usePointsBalanceRead() {
  const { applyServerBalance, balanceCheckedAt } = usePoints();
  const [isRefreshing, setIsRefreshing] = useState(false);
  // Read through refs: a new balance must not itself read again, and a pull or Retry must not be skipped as "fresh".
  const balanceCheckedAtRef = useRef(balanceCheckedAt);
  useEffect(() => {
    balanceCheckedAtRef.current = balanceCheckedAt;
  });
  const isAskedRef = useRef(false);

  const query = useServerQuery<BalanceRead>({
    queryKey: pointsQueryKeys.balance,
    queryFn: async (signal) => {
      const isAsked = isAskedRef.current;
      isAskedRef.current = false;
      // Fresh enough: the numbers on screen stand and nothing is asked.
      if (!isAsked && !shouldReadBalanceOnFocus(balanceCheckedAtRef.current, serverNow())) return { checkedAt: balanceCheckedAtRef.current };
      return readServerBalance(signal, applyServerBalance);
    },
    rereadOnFocus: ({ now }) => shouldReadBalanceOnFocus(balanceCheckedAtRef.current, now),
    onAnswer: () => setIsRefreshing(false),
  });

  const { refetch } = query;
  const reread = useCallback(() => {
    isAskedRef.current = true;
    refetch();
  }, [refetch]);
  const refresh = useCallback(() => {
    setIsRefreshing(true);
    reread();
  }, [reread]);

  let phase: AdStatusPhase = 'ready';
  if (query.lastFailure !== null) phase = query.lastFailure;
  else if (query.data === undefined) phase = 'loading';
  return { status: null, phase, isRefreshing, refresh, reread };
}
