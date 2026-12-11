import { useEffect } from 'react';
import { AppState } from 'react-native';
import { checkPurchasesOnOpen, syncStoreAccount } from '../actions';
import { useSignedInSession } from '@/state/AccountProvider';
import { usePoints } from '@/state/PointsProvider';

const FIRST_RUN_DELAY_MS = 1500;

/**
 * What points need each time the app opens or comes back to the front, once
 * signed in: tell the store who is buying, then ask the server to point any
 * purchase that was never confirmed (the app was killed mid-purchase) and
 * report the balance. The first run waits a moment so it never competes with
 * the first paint. The purchase check runs at every open, and on coming back
 * to the front at most once in ten minutes.
 */
export function usePointsHousekeeping(): void {
  const { account } = useSignedInSession();
  const { applyServerBalance } = usePoints();
  const accountId = account.id;

  useEffect(() => {
    let isActive = true;
    const run = (isColdStart: boolean) => {
      void syncStoreAccount(accountId)
        .then(() =>
          isActive
            ? checkPurchasesOnOpen(accountId, { onBalance: (units, sendable) => isActive && (sendable === undefined ? applyServerBalance(units) : applyServerBalance(units, sendable)) }, { isColdStart })
            : undefined,
        )
        .catch((error: unknown) => console.warn('[reviewer] points housekeeping failed', error));
    };
    const firstRun = setTimeout(() => run(true), FIRST_RUN_DELAY_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') run(false);
    });
    return () => {
      isActive = false;
      clearTimeout(firstRun);
      subscription.remove();
    };
  }, [accountId, applyServerBalance]);
}
