/**
 * The ads SDK's one-time request configuration (spec D9 and Ed's 13 Dec decision), as plain data so a test can hold
 * it to an exact object. Only `adMobAdsGateway.ts` hands it to the SDK, before the SDK starts.
 *
 * - Max ad content rating: Android G (the store rating is likely Everyone, and Play wants ads that suit it), iOS T
 *   (the app is rated 16+ there). The AdMob account's own maximum stays T.
 * - Not child-directed: the audience is 16 and up, outside the Families policy.
 * - Not under the age of consent: 16 is at or above every EEA and UK age of digital consent, so nobody in the
 *   audience is below it. Both tags are set to false on purpose, never left unset, so the behaviour is stated here.
 * - Publisher first-party personalization: off.
 */
export type AdContentRating = 'G' | 'T';

export type AdRequestConfiguration = {
  readonly maxAdContentRating: AdContentRating;
  readonly tagForChildDirectedTreatment: false;
  readonly tagForUnderAgeOfConsent: false;
  readonly publisherPrivacyPersonalizationState: 'disabled';
};

const MAX_RATING_BY_PLATFORM: Record<'android' | 'ios', AdContentRating> = { android: 'G', ios: 'T' };

export function buildAdRequestConfiguration(platform: 'android' | 'ios'): AdRequestConfiguration {
  return Object.freeze({
    maxAdContentRating: MAX_RATING_BY_PLATFORM[platform],
    tagForChildDirectedTreatment: false,
    tagForUnderAgeOfConsent: false,
    publisherPrivacyPersonalizationState: 'disabled',
  });
}
