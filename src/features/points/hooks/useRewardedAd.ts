import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { issueAdToken, fetchAdStatus, type AdStatus } from '@/api/pointAds';
import { checkLowPoints } from '../actions';
import { hasAcceptedAdExplainer, rememberAdExplainer } from '../ads/adExplainer';
import { getAdsGateway, getRewardedAdUnitId } from '../ads/getAdsGateway';
import { createRewardedAdFlow, type AdFlowState } from '../ads/rewardedAdFlow';
import { monotonicNow } from '@/lib/serverClock';
import { useAccount } from '@/state/AccountProvider';

type Handlers = {
  /** The balance (units) on screen when the tap happens. */
  balanceUnits: number | null;
  onCredited: (status: AdStatus) => void;
  onRefused: () => void;
  onGaveUp: () => void;
};

/** What the flow reads late: the newest handlers, and the abort of the screen's current mount. */
class LatestInputs {
  private handlers: Handlers;
  private controller: AbortController | null = null;
  private isUnder13 = true;

  constructor(handlers: Handlers) {
    this.handlers = handlers;
  }

  setHandlers(next: Handlers) {
    this.handlers = next;
  }

  setIsUnder13(next: boolean) {
    this.isUnder13 = next;
  }

  readIsUnder13(): boolean {
    return this.isUnder13;
  }

  readHandlers(): Handlers {
    return this.handlers;
  }

  readSignal(): AbortSignal | undefined {
    return this.controller?.signal;
  }

  begin() {
    this.controller = new AbortController();
  }

  end() {
    this.controller?.abort();
  }
}

/**
 * "Watch an ad" for the Earn screen. The hook starts nothing by itself: no
 * request is made and the ads SDK stays unloaded until `watch` is called. When
 * the point lands the screen is handed the server's status; on unmount the ad,
 * every listener, every timer and every request is released and nothing is set
 * afterwards.
 */
export function useRewardedAd(handlers: Handlers) {
  // The flow is made once; it reads the newest handlers and the current abort through this box.
  const [box] = useState(() => new LatestInputs(handlers));
  // The server's word on the age, or under 13 while the account has not loaded (a safe default for the ads).
  const isUnder13 = useAccount().serverAccount?.isUnder13 ?? true;
  useEffect(() => {
    box.setHandlers(handlers);
    box.setIsUnder13(isUnder13);
  });

  const [flow] = useState(() =>
    createRewardedAdFlow({
      gateway: getAdsGateway(),
      adUnitId: getRewardedAdUnitId,
      hasAcceptedExplainer: hasAcceptedAdExplainer,
      rememberExplainer: rememberAdExplainer,
      issueToken: () => issueAdToken(box.readSignal()),
      fetchStatus: () => fetchAdStatus(box.readSignal()),
      isUnder13: () => box.readIsUnder13(),
      knownBalance: () => box.readHandlers().balanceUnits ?? undefined,
      onCredited: (status) => {
        box.readHandlers().onCredited(status);
        // A point earned can lift the balance back above the alert's number, which re-arms it.
        void checkLowPoints(status.balanceUnits).catch((error: unknown) => console.warn('[reviewer] low points check failed', error));
      },
      onRefused: () => box.readHandlers().onRefused(),
      onGaveUp: () => box.readHandlers().onGaveUp(),
      setTimer: (run, ms) => setTimeout(run, ms),
      clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
      now: monotonicNow,
    }),
  );

  // Attached for as long as the screen is. React runs an effect twice in
  // development; attach brings the flow back after the first cleanup.
  useEffect(() => {
    box.begin();
    flow.attach();
    return () => {
      flow.detach();
      box.end();
    };
  }, [flow, box]);

  const state: AdFlowState = useSyncExternalStore(flow.subscribe, flow.getState, flow.getState);

  return {
    state,
    /** The tap on "Watch an ad". */
    watch: useCallback(() => void flow.watch(), [flow]),
    /** "Watch an ad" on the explainer. */
    acceptExplainer: useCallback(() => void flow.acceptExplainer(), [flow]),
    /** "Not now", Back, or closing the sheet. */
    cancel: flow.cancel,
  };
}
