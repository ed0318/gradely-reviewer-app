import { Platform } from 'react-native';
import type { AdAudience, AdConsentResult, AdsGateway } from './adsGateway';
import { buildAdRequestConfiguration, isSameAdRequestConfiguration, type AdRequestConfiguration } from './adRequestConfiguration';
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
/** What the SDK was last given, so a different audience (another account on the phone, a birthday) sets it again. */
let appliedConfiguration: AdRequestConfiguration | null = null;
/** The audience Google's form was last answered for. Ads may be requested for the rest of the session without asking again, for that audience. */
let consentGivenForUnder13: boolean | null = null;

const configurationFor = ({ isUnder13 }: AdAudience): AdRequestConfiguration => buildAdRequestConfiguration(Platform.OS === 'ios' ? 'ios' : 'android', isUnder13);

async function applyConfiguration(configuration: AdRequestConfiguration): Promise<void> {
  const { default: mobileAds, MaxAdContentRating } = sdk();
  await mobileAds().setRequestConfiguration({ ...configuration, maxAdContentRating: MaxAdContentRating[configuration.maxAdContentRating] });
  appliedConfiguration = configuration;
}

async function startSdk(configuration: AdRequestConfiguration): Promise<void> {
  // Set before the SDK starts, as its docs ask (AC29: this exact object, then `initialize`).
  await applyConfiguration(configuration);
  await sdk().default().initialize();
}

async function gatherConsent(audience: AdAudience): Promise<AdConsentResult> {
  if (consentGivenForUnder13 === audience.isUnder13) return { canRequestAds: true };
  const { AdsConsent } = sdk();
  let canRequestAds: boolean;
  try {
    // Under 13 the form is asked for as under the age of consent, where the library takes it.
    canRequestAds = (await AdsConsent.gatherConsent({ tagForUnderAgeOfConsent: audience.isUnder13 })).canRequestAds;
  } catch (error) {
    // The form could not be loaded (no network to Google, no message published). Outside the EEA and UK nothing is
    // required, and Google's own last-known answer says so; inside, `canRequestAds` stays false.
    console.warn('[reviewer] the ad consent step failed', error);
    canRequestAds = (await AdsConsent.getConsentInfo()).canRequestAds;
  }
  consentGivenForUnder13 = canRequestAds ? audience.isUnder13 : null;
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

  async initialize(audience) {
    const configuration = configurationFor(audience);
    // A failed start is forgotten, so the next tap tries again.
    initializing ??= startSdk(configuration).catch((err: unknown) => {
      initializing = null;
      appliedConfiguration = null;
      throw err;
    });
    await initializing;
    // The same audience as the last ad costs nothing; another one is set before this ad loads.
    if (!isSameAdRequestConfiguration(appliedConfiguration, configuration)) await applyConfiguration(configuration);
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
