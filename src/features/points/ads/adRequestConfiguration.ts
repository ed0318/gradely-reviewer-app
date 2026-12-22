/**
 * The ads SDK's request configuration (reviewer-adults-only, D2), as plain data so a test can hold it to an exact
 * object. Only `adMobAdsGateway.ts` hands it to the SDK, once, before the SDK starts. It is the same for every
 * account and both platforms, because the app is for adults (18 or older) and nothing about an ad depends on who is
 * signed in.
 *
 * - Max ad content rating G on Android and iOS: a child may be watching beside the parent (T5, Q-L3). The AdMob
 *   account's own maximum stays as it is.
 * - Not child-directed and not under the age of consent: both false on purpose, never left unset, so the behaviour is
 *   stated here.
 * - Personalization is not a setting here. `publisherPrivacyPersonalizationState: 'disabled'` was dropped (B1, 21 Dec):
 *   the ads package (17.5.0) discards it in `validateAdRequestConfiguration` and neither native half reads
 *   it. Ads stay non-personalised because every request sends `requestNonPersonalizedAdsOnly: true`
 *   (`adRequestOptions.ts`, held by `adRequestReachesNative.test.ts`).
 */
export type AdContentRating = 'G';

export type AdRequestConfiguration = {
  readonly maxAdContentRating: AdContentRating;
  readonly tagForChildDirectedTreatment: false;
  readonly tagForUnderAgeOfConsent: false;
};

export const AD_REQUEST_CONFIGURATION: AdRequestConfiguration = Object.freeze({
  maxAdContentRating: 'G',
  tagForChildDirectedTreatment: false,
  tagForUnderAgeOfConsent: false,
});
