/**
 * The ads SDK's request configuration (spec D9, Ed's 13 and 16 Dec decisions), as plain data so a test can hold it to
 * an exact object. Only `adMobAdsGateway.ts` hands it to the SDK, before the SDK starts and again before a load when it
 * has changed.
 *
 * - Max ad content rating: Android G, iOS T for 13 and up (the AdMob account's own maximum stays T). Under 13: Android G,
 *   iOS PG (Apple's ceiling for a young audience that still leaves ads to fill).
 * - Under 13, or an account the server has not told us about yet: child-directed and under the age of consent, both
 *   true. Everyone else: both false, on purpose, never left unset, so the behaviour is stated here.
 * - Publisher first-party personalization: off, for everyone.
 */
export type AdContentRating = 'G' | 'PG' | 'T';

export type AdRequestConfiguration = {
  readonly maxAdContentRating: AdContentRating;
  readonly tagForChildDirectedTreatment: boolean;
  readonly tagForUnderAgeOfConsent: boolean;
  readonly publisherPrivacyPersonalizationState: 'disabled';
};

const MAX_RATING: Record<'android' | 'ios', { under13: AdContentRating; thirteenPlus: AdContentRating }> = {
  android: { under13: 'G', thirteenPlus: 'G' },
  ios: { under13: 'PG', thirteenPlus: 'T' },
};

export function buildAdRequestConfiguration(platform: 'android' | 'ios', isUnder13: boolean): AdRequestConfiguration {
  return Object.freeze({
    maxAdContentRating: isUnder13 ? MAX_RATING[platform].under13 : MAX_RATING[platform].thirteenPlus,
    tagForChildDirectedTreatment: isUnder13,
    tagForUnderAgeOfConsent: isUnder13,
    publisherPrivacyPersonalizationState: 'disabled',
  });
}

export function isSameAdRequestConfiguration(left: AdRequestConfiguration | null, right: AdRequestConfiguration): boolean {
  return (
    left !== null &&
    left.maxAdContentRating === right.maxAdContentRating &&
    left.tagForChildDirectedTreatment === right.tagForChildDirectedTreatment &&
    left.tagForUnderAgeOfConsent === right.tagForUnderAgeOfConsent &&
    left.publisherPrivacyPersonalizationState === right.publisherPrivacyPersonalizationState
  );
}
