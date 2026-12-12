import { useCallback, useState } from 'react';
import { updateQueryData, useLocalQuery } from '@/lib/query';
import { retryPendingCharges } from '../actions';
import { isChargeStillPending } from '../chargeFlow';
import { examsQueryKeys } from '../examsQueryKeys';
import { dismissNotMade, useNotMadeNotices } from '../notMadeNotices';
import { readPendingChargeCount } from '../queries';
import { usePoints } from '@/state/PointsProvider';
import { useIsMountedRef } from '@/state/useIsMountedRef';

/**
 * How many exams are saved but not yet charged for (the phone was offline), and a way to try them now
 * (`['exams','pendingCharges']`). Counted when Home opens and again when an exam change (a charge settled) marks it stale.
 */
export function usePendingCharges() {
  const { applyServerBalance } = usePoints();
  const isMountedRef = useIsMountedRef();
  const { data } = useLocalQuery<number>({ queryKey: examsQueryKeys.pendingCharges, queryFn: readPendingChargeCount });
  const count = data ?? 0;
  const [isRetrying, setIsRetrying] = useState(false);
  const [isStillOffline, setIsStillOffline] = useState(false);
  const notices = useNotMadeNotices();

  const retryNow = useCallback(async () => {
    setIsRetrying(true);
    setIsStillOffline(false);
    try {
      const outcomes = await retryPendingCharges({ onBalance: applyServerBalance });
      if (isMountedRef.current) setIsStillOffline(outcomes.some((outcome) => outcome.kind === 'offline' || outcome.kind === 'unavailable'));
      // A charge that settled has announced the change, and the signal reads the count again. The count is taken here only
      // when every outcome is still pending (nothing announced): then Try again shows it with no read of the query's own.
      if (outcomes.every(isChargeStillPending)) {
        const total = await readPendingChargeCount();
        updateQueryData<number>(examsQueryKeys.pendingCharges, () => total);
      }
    } catch (error) {
      console.warn('[reviewer] pending charges not retried', error);
    } finally {
      if (isMountedRef.current) setIsRetrying(false);
    }
  }, [applyServerBalance, isMountedRef]);

  return { count, isRetrying, isStillOffline, retryNow, notices, dismissNotice: dismissNotMade };
}
