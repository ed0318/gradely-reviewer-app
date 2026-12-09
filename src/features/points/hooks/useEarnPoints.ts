import { useMemo } from 'react';
import { usePoints } from '@/state/PointsProvider';
import { describeEarnView } from '../earnView';
import { useAdStatus } from './useAdStatus';
import { useRewardedAd } from './useRewardedAd';

/**
 * The Earn screen's state: the server's ad status, the "Watch an ad" flow over
 * it, and what each phase says and shows. When the point lands the status is
 * replaced in place with the server's; when the server refuses or the wait ends
 * without a point, the status is read again.
 */
export function useEarnPoints() {
  const { balanceUnits } = usePoints();
  const ads = useAdStatus();
  const { applyStatus, reread } = ads;
  const rewarded = useRewardedAd({ balanceUnits, onCredited: applyStatus, onRefused: reread, onGaveUp: reread });
  const { state } = rewarded;

  const view = useMemo(() => (ads.status ? describeEarnView(state, ads.status, balanceUnits) : null), [state, ads.status, balanceUnits]);

  return {
    status: ads.status,
    statusPhase: ads.phase,
    statusRetryPhase: ads.retryPhase,
    retryStatus: ads.retry,
    flowState: state,
    view,
    isExplainerOpen: state.phase === 'needsExplainer',
    watch: rewarded.watch,
    acceptExplainer: rewarded.acceptExplainer,
    dismissExplainer: rewarded.cancel,
  };
}
