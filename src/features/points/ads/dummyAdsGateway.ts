import { getMockAdMode } from '@/api/mock/mockAdMode';
import { requestDummyAd } from '@/api/mock/mockAdSheetBridge';
import { creditMockAdReward } from '@/api/mock/mockAds';
import { runOnMockServer } from '@/api/mock/mockTransport';
import type { AdsGateway, RewardedAdOptions, RewardedAdSession, Unsubscribe } from './adsGateway';

/**
 * DEV ONLY: stands in for AdMob while the app runs on the dummy API (see
 * `getAdsGateway`). An ad "loads" after a short pause, "plays" on the full-screen
 * fake ad (`DummyAdScreen`), and when it is watched to the end the dummy
 * server credits the points after `MOCK_SSV_DELAY_MS`, the way AdMob's server
 * callback will reach the real server: from outside the app, with the token.
 */
export const MOCK_SSV_DELAY_MS = 1_500;

/** How long the fake ad takes to load. */
const LOAD_DELAY_MS = 400;

type DummyGatewayOptions = {
  /** Test hook: how long the dummy server takes to credit after the ad is earned. */
  ssvDelayMs?: number;
  loadDelayMs?: number;
  /** Test hook: what the dummy consent form answers. Defaults to "ads may be requested", as outside the EEA. */
  canRequestAds?: boolean;
};

function addListener<T>(list: T[], listener: T): Unsubscribe {
  list.push(listener);
  return () => {
    const index = list.indexOf(listener);
    if (index >= 0) list.splice(index, 1);
  };
}

function createDummySession(adOptions: RewardedAdOptions, options: Required<Pick<DummyGatewayOptions, 'ssvDelayMs' | 'loadDelayMs'>>): RewardedAdSession {
  const onLoaded: Array<() => void> = [];
  const onEarned: Array<() => void> = [];
  const onClosed: Array<() => void> = [];
  const onError: Array<(error: { noFill: boolean }) => void> = [];
  let loadTimer: ReturnType<typeof setTimeout> | null = null;
  let isDestroyed = false;

  const emit = (list: Array<() => void>) => {
    if (!isDestroyed) for (const listener of [...list]) listener();
  };
  const emitError = (error: { noFill: boolean }) => {
    if (!isDestroyed) for (const listener of [...onError]) listener(error);
  };

  return {
    load() {
      loadTimer = setTimeout(() => {
        loadTimer = null;
        if (getMockAdMode() === 'none') emitError({ noFill: true });
        else emit(onLoaded);
      }, options.loadDelayMs);
    },
    async show() {
      const result = await requestDummyAd();
      if (result === 'unavailable') throw new Error('The fake ad screen is not on screen.');
      if (result === 'earned') {
        emit(onEarned);
        // The ad network's server callback: it is not the app's, so it is not cancelled with the ad.
        setTimeout(() => {
          try {
            runOnMockServer((context) => creditMockAdReward(context, adOptions.customData));
          } catch (error) {
            console.warn('[reviewer] the dummy ad credit failed', error);
          }
        }, options.ssvDelayMs);
      }
      emit(onClosed);
    },
    onLoaded: (listener) => addListener(onLoaded, listener),
    onEarnedReward: (listener) => addListener(onEarned, listener),
    onClosed: (listener) => addListener(onClosed, listener),
    onError: (listener) => addListener(onError, listener),
    destroy() {
      isDestroyed = true;
      if (loadTimer !== null) clearTimeout(loadTimer);
      loadTimer = null;
      onLoaded.length = 0;
      onEarned.length = 0;
      onClosed.length = 0;
      onError.length = 0;
    },
  };
}

export function createDummyAdsGateway(overrides: DummyGatewayOptions = {}): AdsGateway {
  const options = { ssvDelayMs: overrides.ssvDelayMs ?? MOCK_SSV_DELAY_MS, loadDelayMs: overrides.loadDelayMs ?? LOAD_DELAY_MS };
  const canRequestAds = overrides.canRequestAds ?? true;
  return {
    gatherConsent: async () => ({ canRequestAds }),
    // The dummy build has no Google form, so there is nothing to reopen.
    isPrivacyOptionsRequired: async () => false,
    showPrivacyOptions: async () => {},
    initialize: async () => {},
    createRewardedAd: (_adUnitId, adOptions) => createDummySession(adOptions, options),
  };
}

export const dummyAdsGateway = createDummyAdsGateway();
