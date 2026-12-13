import { isMockAdAvailable } from '@/api/mock/mockAdMode';
import { adMobAdsGateway } from './adMobAdsGateway';
import type { AdsGateway } from './adsGateway';
import { rewardedAdUnitId } from './adUnitId';
import { dummyAdsGateway } from './dummyAdsGateway';

/** A build with no ad unit: asking it to start fails, and `getRewardedAdUnitId` is null so nobody asks. */
const noAdsGateway: AdsGateway = {
  gatherConsent: () => Promise.reject(new Error('This build has no ads SDK.')),
  isPrivacyOptionsRequired: () => Promise.resolve(false),
  showPrivacyOptions: () => Promise.reject(new Error('This build has no ads SDK.')),
  initialize: () => Promise.reject(new Error('This build has no ads SDK.')),
  createRewardedAd: () => {
    throw new Error('This build has no ads SDK.');
  },
};

/**
 * The gateway this build shows ads through: the dummy one with the dummy API in a development build, AdMob's when the
 * build has a rewarded unit id, otherwise none. Importing the AdMob gateway loads nothing: it requires the SDK only
 * when a student first taps Watch an ad.
 */
export function getAdsGateway(): AdsGateway {
  if (isMockAdAvailable) return dummyAdsGateway;
  return rewardedAdUnitId() ? adMobAdsGateway : noAdsGateway;
}

/** Null when this build has no ad unit: the flow then reports an error and requests nothing. */
export function getRewardedAdUnitId(): string | null {
  return rewardedAdUnitId();
}
