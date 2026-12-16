/**
 * The ads SDK as the rest of the feature sees it: a small interface, copied in
 * shape from gradely-app's `adsSdk.ts`. Three gateways implement it: the AdMob
 * one (`adMobAdsGateway.ts`, the only file that names the package), the dummy
 * one for the dummy API (`dummyAdsGateway.ts`) and none (`getAdsGateway.ts`),
 * so the flow and its tests never know which they have.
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

/**
 * Who the ad is for. Under 13 (or an account the server has not described yet) gets child-directed requests, the lower
 * rating ceiling and the under-age-of-consent flag, on the SDK and on Google's consent form.
 */
export type AdAudience = { isUnder13: boolean };

/** Where the person stands on Google's consent form (UMP). */
export type AdConsentResult = {
  /** False: the form was declined or is still pending (EEA and UK), so no ad may be requested. */
  canRequestAds: boolean;
};

export type AdsGateway = {
  /**
   * Shows Google's consent form where it is required (the EEA and UK) and says whether ads may be requested. Needs no
   * SDK start and sends nothing until the person has asked for an ad. Rejects only when the answer is unknown.
   */
  gatherConsent: (audience: AdAudience) => Promise<AdConsentResult>;
  /** Whether Google says the person must be able to reopen their consent choices (the Settings row). Never rejects. */
  isPrivacyOptionsRequired: () => Promise<boolean>;
  /** Opens Google's privacy choices form. Rejects when it cannot open. */
  showPrivacyOptions: () => Promise<void>;
  /**
   * Starts the SDK, once, after setting its request configuration for the audience. Safe to call again: a call with a
   * different audience sets the configuration again, so it holds before the next load.
   */
  initialize: (audience: AdAudience) => Promise<void>;
  createRewardedAd: (adUnitId: string, options: RewardedAdOptions) => RewardedAdSession;
};
