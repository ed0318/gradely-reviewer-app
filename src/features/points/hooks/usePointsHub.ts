import { usePoints } from '@/state/PointsProvider';
import { isEarnPointsOn } from '../earnPointsSwitch';
import { useAdStatus } from './useAdStatus';
import { useCheapestPackPrice } from './useCheapestPackPrice';
import { usePointsBalanceRead } from './usePointsBalanceRead';

// Chosen once at load, like the switch itself, so the same hook runs on every render.
const useServerRead = isEarnPointsOn ? useAdStatus : usePointsBalanceRead;

/**
 * Everything the Points tab shows: the balance and what can be sent (the
 * cached numbers show at once, the server's replace them), the ad status for
 * the Earn row (only while Earn points is on; off, the balance comes from /me
 * and no ad status is read), and the cheapest pack's price for the Buy row.
 */
export function usePointsHub() {
  const { balanceUnits, sendableUnits, balanceCheckedAt } = usePoints();
  const ads = useServerRead();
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
