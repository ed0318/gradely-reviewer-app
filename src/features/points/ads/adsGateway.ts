/**
 * The ads SDK as the rest of the feature sees it: a small interface, copied in
 * shape from gradely-app's `adsSdk.ts`. In Phase 1 only the dummy gateway
 * (`dummyAdsGateway.ts`) implements it; the real AdMob gateway arrives in
 * Phase 2 behind this same interface, so the flow and its tests do not change.
 */
export type Unsubscribe = () => void;

/** What an ad request may carry: the one-time token the server issued, handed back to it by the ad network. */
export type RewardedAdOptions = { customData: string };

/** One rewarded ad, from request to close. */
export type RewardedAdSession = {
  load: () => void;
  /** Rejects when the ad is not loaded or is already showing. */
  show: () => Promise<void>;
  onLoaded: (listener: () => void) => Unsubscribe;
  /** The ad was watched to the end. The point is credited by the server, not by this. */
  onEarnedReward: (listener: () => void) => Unsubscribe;
  onClosed: (listener: () => void) => Unsubscribe;
  /** `noFill` is "no ad to show", the routine failure; anything else is a real fault. */
  onError: (listener: (error: { noFill: boolean }) => void) => Unsubscribe;
  destroy: () => void;
};

export type AdsGateway = {
  /** Starts the SDK, once. Safe to call again. */
  initialize: () => Promise<void>;
  createRewardedAd: (adUnitId: string, options: RewardedAdOptions) => RewardedAdSession;
};
