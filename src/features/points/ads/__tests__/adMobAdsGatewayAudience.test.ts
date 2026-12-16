import { createRequire } from 'node:module';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * QA for reviewer-age-11-plus (plan A9, A10; orchestrator Q3): Google's consent form carries the under-age-of-consent
 * flag for the person the ad is for, and a child-directed configuration that cannot be applied fails closed (no ad is
 * loaded on a stale 13-and-up configuration). Same stand-in for the SDK as `adMobAdsGateway.test.ts`.
 */

const platform = vi.hoisted(() => ({ OS: 'android' as 'android' | 'ios' }));
vi.mock('react-native', () => ({ Platform: platform }));

const PACKAGE = 'react-native-google-mobile-ads';
const nodeRequire = createRequire(import.meta.url);
const packagePath = nodeRequire.resolve(PACKAGE);

function buildFakeSdk() {
  const order: string[] = [];
  const instance = {
    setRequestConfiguration: vi.fn(async (_configuration: unknown) => void order.push('setRequestConfiguration')),
    initialize: vi.fn(async () => void order.push('initialize')),
  };
  const sdk = {
    default: () => instance,
    MaxAdContentRating: { G: 'G', PG: 'PG', T: 'T', MA: 'MA' },
    AdsConsent: {
      gatherConsent: vi.fn(async (_options?: unknown) => ({ canRequestAds: true })),
      getConsentInfo: vi.fn(async () => ({ canRequestAds: true, privacyOptionsRequirementStatus: 'NOT_REQUIRED' })),
      showPrivacyOptionsForm: vi.fn(async () => undefined),
    },
    AdsConsentPrivacyOptionsRequirementStatus: { REQUIRED: 'REQUIRED', NOT_REQUIRED: 'NOT_REQUIRED', UNKNOWN: 'UNKNOWN' },
    RewardedAd: { createForAdRequest: vi.fn() },
    RewardedAdEventType: { LOADED: 'rewarded_loaded', EARNED_REWARD: 'rewarded_earned_reward' },
    AdEventType: { CLOSED: 'closed', ERROR: 'error' },
  };
  return { sdk, instance, order };
}

let fake: ReturnType<typeof buildFakeSdk>;

beforeEach(() => {
  fake = buildFakeSdk();
  const entry = { id: packagePath, filename: packagePath, loaded: true, children: [], paths: [] } as unknown as NodeJS.Module;
  Object.defineProperty(entry, 'exports', { configurable: true, get: () => fake.sdk });
  nodeRequire.cache[packagePath] = entry;
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  delete nodeRequire.cache[packagePath];
  platform.OS = 'android';
});

async function loadGateway(os: 'android' | 'ios' = 'android') {
  platform.OS = os;
  vi.resetModules();
  return (await import('../adMobAdsGateway')).adMobAdsGateway;
}

const UNDER_13 = { isUnder13: true };
const THIRTEEN_PLUS = { isUnder13: false };

describe("Google's consent form for the person the ad is for (A9)", () => {
  it('asks as under the age of consent for under 13, and not for 13 and up', async () => {
    const gateway = await loadGateway();
    await gateway.gatherConsent(UNDER_13);
    expect(fake.sdk.AdsConsent.gatherConsent).toHaveBeenLastCalledWith({ tagForUnderAgeOfConsent: true });

    const other = await loadGateway();
    await other.gatherConsent(THIRTEEN_PLUS);
    expect(fake.sdk.AdsConsent.gatherConsent).toHaveBeenLastCalledWith({ tagForUnderAgeOfConsent: false });
  });

  it("a 13-and-up yes is not reused for an under-13 account on the same phone: the form is asked again with the child's flag", async () => {
    const gateway = await loadGateway();
    await gateway.gatherConsent(THIRTEEN_PLUS);
    await gateway.gatherConsent(UNDER_13);
    expect(fake.sdk.AdsConsent.gatherConsent).toHaveBeenCalledTimes(2);
    expect(fake.sdk.AdsConsent.gatherConsent).toHaveBeenLastCalledWith({ tagForUnderAgeOfConsent: true });
  });
});

describe('a child configuration that cannot be applied fails closed (A10, Q3)', () => {
  it('a first start whose configuration is refused never starts the SDK, and the next tap sets it again first', async () => {
    const gateway = await loadGateway('ios');
    fake.instance.setRequestConfiguration.mockRejectedValueOnce(new Error('bridge not ready'));
    await expect(gateway.initialize(UNDER_13)).rejects.toThrow('bridge not ready');
    expect(fake.instance.initialize).not.toHaveBeenCalled();

    await gateway.initialize(UNDER_13);
    expect(fake.order).toEqual(['setRequestConfiguration', 'initialize']);
    expect(fake.instance.setRequestConfiguration).toHaveBeenLastCalledWith(expect.objectContaining({ tagForChildDirectedTreatment: true, maxAdContentRating: 'PG' }));
  });

  it('a hand-over from 13 and up to under 13 whose child configuration is refused rejects, so the ad is not loaded on the 13-and-up one', async () => {
    const gateway = await loadGateway('ios');
    await gateway.initialize(THIRTEEN_PLUS);
    fake.instance.setRequestConfiguration.mockRejectedValueOnce(new Error('refused'));

    await expect(gateway.initialize(UNDER_13)).rejects.toThrow('refused');
    // The next tap tries the child configuration again rather than treating the old one as applied.
    await gateway.initialize(UNDER_13);
    expect(fake.instance.setRequestConfiguration).toHaveBeenCalledTimes(3);
    expect(fake.instance.setRequestConfiguration).toHaveBeenLastCalledWith({
      maxAdContentRating: 'PG',
      tagForChildDirectedTreatment: true,
      tagForUnderAgeOfConsent: true,
      publisherPrivacyPersonalizationState: 'disabled',
    });
    expect(fake.instance.initialize).toHaveBeenCalledOnce();
  });
});
