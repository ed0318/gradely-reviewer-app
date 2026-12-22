import type { AdConsentResult, AdsGateway } from './adsGateway';
import { AD_REQUEST_CONFIGURATION } from './adRequestConfiguration';
import { rewardedRequestOptions } from './adRequestOptions';

/**
 * The AdMob gateway: the one file in the app that names `react-native-google-mobile-ads` (`adsBoundary.test.ts`).
 * A port of gradely-app's `adsSdk.ts`, plus Google's consent form (UMP).
 *
 * The package is required when first needed, never at launch: a top-level import would start the module with the
 * app, and a build made before the package was added (an older development client) has no native half and would take
 * the whole app down. Nothing leaves the phone until a student taps Watch an ad: the consent form and the SDK start
 * come after the explainer was accepted and the server issued a token (`rewardedAdFlow.ts`).
 */
type Sdk = typeof import('react-native-google-mobile-ads');

function sdk(): Sdk {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('react-native-google-mobile-ads') as Sdk;
}

let initializing: Promise<void> | null = null;
/** True once Google's form was answered with "ads may be requested". They may be for the rest of the session without asking again. */
let isConsentGiven = false;

async function startSdk(): Promise<void> {
  // Set once, before the SDK starts, as its docs ask (AC16: this exact object, then `initialize`).
  const { default: mobileAds, MaxAdContentRating } = sdk();
  await mobileAds().setRequestConfiguration({ ...AD_REQUEST_CONFIGURATION, maxAdContentRating: MaxAdContentRating[AD_REQUEST_CONFIGURATION.maxAdContentRating] });
  await mobileAds().initialize();
}

async function gatherConsent(): Promise<AdConsentResult> {
  if (isConsentGiven) return { canRequestAds: true };
  const { AdsConsent } = sdk();
  let canRequestAds: boolean;
  try {
    canRequestAds = (await AdsConsent.gatherConsent({ tagForUnderAgeOfConsent: AD_REQUEST_CONFIGURATION.tagForUnderAgeOfConsent })).canRequestAds;
  } catch (error) {
    // The form could not be loaded (no network to Google, no message published). Outside the EEA and UK nothing is
    // required, and Google's own last-known answer says so; inside, `canRequestAds` stays false.
    console.warn('[reviewer] the ad consent step failed', error);
    canRequestAds = (await AdsConsent.getConsentInfo()).canRequestAds;
  }
  isConsentGiven = canRequestAds;
  return { canRequestAds };
}

export const adMobAdsGateway: AdsGateway = {
  gatherConsent,

  async isPrivacyOptionsRequired() {
    try {
      const { AdsConsent, AdsConsentPrivacyOptionsRequirementStatus } = sdk();
      return (await AdsConsent.getConsentInfo()).privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
    } catch (error) {
      console.warn('[reviewer] the ad privacy options status could not be read', error);
      return false;
    }
  },

  async showPrivacyOptions() {
    await sdk().AdsConsent.showPrivacyOptionsForm();
  },

  async initialize() {
    // A failed start is forgotten, so the next tap tries again.
    initializing ??= startSdk().catch((err: unknown) => {
      initializing = null;
      throw err;
    });
    await initializing;
  },

  createRewardedAd(adUnitId, options) {
    const { RewardedAd, RewardedAdEventType, AdEventType } = sdk();
    const requestOptions = rewardedRequestOptions(options.customData);
    const ad = RewardedAd.createForAdRequest(adUnitId, { ...requestOptions, serverSideVerificationOptions: { ...requestOptions.serverSideVerificationOptions } });

    return {
      load: () => ad.load(),
      show: () => ad.show(),
      onLoaded: (listener) => ad.addAdEventListener(RewardedAdEventType.LOADED, () => listener()),
      onEarnedReward: (listener) => ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => listener()),
      onClosed: (listener) => ad.addAdEventListener(AdEventType.CLOSED, () => listener()),
      onError: (listener) =>
        ad.addAdEventListener(AdEventType.ERROR, (error) => {
          const reason = (error as { reason?: string } | undefined)?.reason;
          listener({ noFill: reason === 'no-fill' || reason === 'mediation-no-fill' });
        }),
      destroy: () => ad.destroy(),
    };
  },
};
