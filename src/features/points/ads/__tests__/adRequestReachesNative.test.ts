import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * reviewer-adults-only AC16, D2, on both platforms: what the ads package hands to its native half, not only what the app
 * hands to the package. `adMobAdsGateway.test.ts` holds the first; here the gateway's calls go through the installed
 * package's own checks, which copy the keys they know and drop the rest.
 */

const platform = vi.hoisted(() => ({ OS: 'android' as 'android' | 'ios' }));
vi.mock('react-native', () => ({ Platform: platform }));

const nodeRequire = createRequire(import.meta.url);
const packagePath = nodeRequire.resolve('react-native-google-mobile-ads');
const packageFile = (name: string) => nodeRequire(join(dirname(packagePath), name)) as Record<string, never>;
const { validateAdRequestConfiguration } = packageFile('validateAdRequestConfiguration.js') as unknown as { validateAdRequestConfiguration: (configuration: unknown) => unknown };
const { validateAdRequestOptions } = packageFile('validateAdRequestOptions.js') as unknown as { validateAdRequestOptions: (options: unknown) => unknown };
const { MaxAdContentRating } = packageFile('MaxAdContentRating.js') as unknown as { MaxAdContentRating: Record<string, string> };

const TOKEN = 'A'.repeat(43);
let native: { configurations: unknown[]; consentOptions: unknown[]; requests: unknown[] };

beforeEach(() => {
  native = { configurations: [], consentOptions: [], requests: [] };
  const instance = { setRequestConfiguration: async (configuration: unknown) => void native.configurations.push(validateAdRequestConfiguration(configuration)), initialize: async () => [] };
  const sdk = {
    default: () => instance,
    MaxAdContentRating,
    AdsConsent: { gatherConsent: async (options: unknown) => (native.consentOptions.push(options), { canRequestAds: true }) },
    RewardedAd: { createForAdRequest: (_unit: string, options: unknown) => (native.requests.push(validateAdRequestOptions(options)), {}) },
  };
  nodeRequire.cache[packagePath] = { id: packagePath, filename: packagePath, loaded: true, children: [], paths: [], exports: sdk } as unknown as NodeJS.Module;
});
afterEach(() => {
  delete nodeRequire.cache[packagePath];
  platform.OS = 'android';
});

/** One Watch an ad, as `rewardedAdFlow.ts` orders it. */
async function watchAnAd(os: 'android' | 'ios') {
  platform.OS = os;
  vi.resetModules();
  const { adMobAdsGateway } = await import('../adMobAdsGateway');
  await adMobAdsGateway.gatherConsent();
  await adMobAdsGateway.initialize();
  adMobAdsGateway.createRewardedAd('unit', { customData: TOKEN });
}

describe.each(['android', 'ios'] as const)('%s: what reaches the native ads SDK', (os) => {
  it('rated G, not child-directed, not under the age of consent, for every account', async () => {
    await watchAnAd(os);
    expect(native.configurations).toHaveLength(1);
    expect(native.configurations[0]).toMatchObject({ maxAdContentRating: 'G', tagForChildDirectedTreatment: false, tagForUnderAgeOfConsent: false });
    expect(native.configurations[0]).not.toHaveProperty('ageRestrictedTreatment');
    expect(native.consentOptions).toEqual([{ tagForUnderAgeOfConsent: false }]);
  });

  it('the ad request itself is non-personalized and carries only the server token', async () => {
    await watchAnAd(os);
    // `requestAgent` is the package naming its own version.
    expect(native.requests).toEqual([{ requestAgent: expect.stringMatching(/^rn-invertase-/), requestNonPersonalizedAdsOnly: true, serverSideVerificationOptions: { customData: TOKEN } }]);
  });

  /**
   * B1 (docs/qa/reviewer-adults-only.md): the package drops `publisherPrivacyPersonalizationState` before native, so the
   * app no longer sends it. Personalization is off through the request flag above, never through the configuration.
   */
  it('the configuration carries nothing about personalization, because the package would drop it', async () => {
    await watchAnAd(os);
    expect(native.configurations[0]).not.toHaveProperty('publisherPrivacyPersonalizationState');
    expect(Object.keys(native.configurations[0] as object).sort()).toEqual(['maxAdContentRating', 'tagForChildDirectedTreatment', 'tagForUnderAgeOfConsent']);
  });
});
