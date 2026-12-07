import { usePoints } from '@/state/PointsProvider';
import { useAdStatus } from './useAdStatus';
import { useCheapestPackPrice } from './useCheapestPackPrice';

/**
 * Everything the Points tab shows: the balance and what can be sent (the
 * cached numbers show at once, the server's replace them), the ad status for
 * the Earn row, and the cheapest pack's price for the Buy row.
 */
export function usePointsHub() {
  const { balanceUnits, sendableUnits, balanceCheckedAt } = usePoints();
  const ads = useAdStatus();
  const cheapestPrice = useCheapestPackPrice();
  return {
    balanceUnits,
    sendableUnits,
    balanceCheckedAt,
    adStatus: ads.status,
    isOffline: ads.phase === 'offline',
    /** The balance could not be read and there is no earlier number to show. */
    hasLoadFailed: ads.phase === 'error' && balanceUnits === null,
    isRefreshing: ads.isRefreshing,
    refresh: ads.refresh,
    retry: ads.reread,
    cheapestPrice,
  };
}
