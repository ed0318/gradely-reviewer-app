import { isMockAdAvailable } from '@/api/mock/mockAdMode';
import type { AdsGateway } from './adsGateway';
import { dummyAdsGateway } from './dummyAdsGateway';

/** The one ad unit id the dummy gateway answers to. Nothing like a real AdMob id, so it can never be sent to AdMob. */
const DUMMY_AD_UNIT_ID = 'dummy-rewarded-unit';

/** A build with no ads SDK: asking it to start fails, and `getRewardedAdUnitId` is null so nobody asks. */
const noAdsGateway: AdsGateway = {
  initialize: () => Promise.reject(new Error('This build has no ads SDK.')),
  createRewardedAd: () => {
    throw new Error('This build has no ads SDK.');
  },
};

/**
 * The gateway this build shows ads through: the dummy one with the dummy API
 * in a development build, otherwise none. Phase 2 returns the AdMob gateway here.
 */
export function getAdsGateway(): AdsGateway {
  return isMockAdAvailable ? dummyAdsGateway : noAdsGateway;
}

/** Null when this build has no ad unit: the flow then reports an error and requests nothing. */
export function getRewardedAdUnitId(): string | null {
  return isMockAdAvailable ? DUMMY_AD_UNIT_ID : null;
}
