import { createRequire } from 'node:module';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The AdMob gateway itself (spec D9, D10, AC22, AC23, AC29, AC30), against a stand-in for
 * `react-native-google-mobile-ads`. The gateway `require`s the package lazily, so the stand-in is put in Node's
 * require cache under the package's own path; a getter counts every time the gateway loads it.
 */

const platform = vi.hoisted(() => ({ OS: 'android' as 'android' | 'ios' }));
vi.mock('react-native', () => ({ Platform: platform }));

const PACKAGE = 'react-native-google-mobile-ads';
const TOKEN = 'A'.repeat(43);

const nodeRequire = createRequire(import.meta.url);
const packagePath = nodeRequire.resolve(PACKAGE);

type Listener = (payload?: unknown) => void;

function buildFakeSdk() {
  const order: string[] = [];
  const listeners = new Map<string, Listener>();
  const instance = {
    setRequestConfiguration: vi.fn(async (_configuration: unknown) => void order.push('setRequestConfiguration')),
    initialize: vi.fn(async () => void order.push('initialize')),
  };
  const rewardedAd = {
    load: vi.fn(),
    show: vi.fn(async () => undefined),
    destroy: vi.fn(),
    addAdEventListener: vi.fn((type: string, listener: Listener) => {
      listeners.set(type, listener);
      return () => listeners.delete(type);
    }),
  };
  const sdk = {
    default: () => instance,
    MaxAdContentRating: { G: 'G', PG: 'PG', T: 'T', MA: 'MA' },
    AdsConsent: {
      gatherConsent: vi.fn(async () => ({ canRequestAds: true })),
      getConsentInfo: vi.fn(async () => ({ canRequestAds: true, privacyOptionsRequirementStatus: 'NOT_REQUIRED' })),
      showPrivacyOptionsForm: vi.fn(async () => undefined),
    },
    AdsConsentPrivacyOptionsRequirementStatus: { REQUIRED: 'REQUIRED', NOT_REQUIRED: 'NOT_REQUIRED', UNKNOWN: 'UNKNOWN' },
    RewardedAd: { createForAdRequest: vi.fn((_unit: string, _options: unknown) => rewardedAd) },
    RewardedAdEventType: { LOADED: 'rewarded_loaded', EARNED_REWARD: 'rewarded_earned_reward' },
    AdEventType: { CLOSED: 'closed', ERROR: 'error' },
  };
  return { sdk, instance, rewardedAd, listeners, order };
}

let fake: ReturnType<typeof buildFakeSdk>;
let loads = 0;

function installFakeSdk() {
  fake = buildFakeSdk();
  loads = 0;
  const entry = { id: packagePath, filename: packagePath, loaded: true, children: [], paths: [] } as unknown as NodeJS.Module;
  Object.defineProperty(entry, 'exports', {
    configurable: true,
    get: () => {
      loads += 1;
      return fake.sdk;
    },
  });
  nodeRequire.cache[packagePath] = entry;
}

/** A fresh copy of the gateway: its "started" and "consent this session" memory lives at module level. */
async function loadGateway(os: 'android' | 'ios' = 'android') {
  platform.OS = os;
  vi.resetModules();
  return (await import('../adMobAdsGateway')).adMobAdsGateway;
}

beforeEach(() => {
  installFakeSdk();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  delete nodeRequire.cache[packagePath];
  platform.OS = 'android';
});

describe('nothing reaches the SDK before Watch an ad (AC23)', () => {
  it('loading the gateway (and the screens that import it) does not load the package', async () => {
    const gateway = await loadGateway();
    expect(loads).toBe(0);
    // The counter does see the gateway's own lazy require, once it is first needed.
    await gateway.gatherConsent(ADULT);
    expect(loads).toBeGreaterThan(0);
  });
});

const UNDER_13 = { isUnder13: true };
const ADULT = { isUnder13: false };
const configurationOf = (rating: string, isUnder13: boolean) => ({
  maxAdContentRating: rating,
  tagForChildDirectedTreatment: isUnder13,
  tagForUnderAgeOfConsent: isUnder13,
  publisherPrivacyPersonalizationState: 'disabled',
});

describe('the request configuration is set before the SDK starts (AC14, AC15)', () => {
  it.each([
    ['android', true, 'G'],
    ['android', false, 'G'],
    ['ios', true, 'PG'],
    ['ios', false, 'T'],
  ] as const)('%s, under 13 = %s: exactly rating %s with the matching tags, then initialize', async (os, isUnder13, rating) => {
    const gateway = await loadGateway(os);
    await gateway.initialize({ isUnder13 });
    expect(fake.order).toEqual(['setRequestConfiguration', 'initialize']);
    expect(fake.instance.setRequestConfiguration).toHaveBeenCalledWith(configurationOf(rating, isUnder13));
  });

  it('sets the configuration again before the next load when the audience changed, and not when it did not (AC15, R4)', async () => {
    const gateway = await loadGateway('ios');
    await gateway.initialize(UNDER_13);
    await gateway.initialize(UNDER_13);
    expect(fake.instance.setRequestConfiguration).toHaveBeenCalledTimes(1);
    await gateway.initialize(ADULT);
    expect(fake.instance.setRequestConfiguration).toHaveBeenCalledTimes(2);
    expect(fake.instance.setRequestConfiguration).toHaveBeenLastCalledWith(configurationOf('T', false));
    await gateway.initialize(UNDER_13);
    expect(fake.instance.setRequestConfiguration).toHaveBeenLastCalledWith(configurationOf('PG', true));
    expect(fake.instance.initialize).toHaveBeenCalledOnce();
  });

  it('starts once, even when two taps ask at the same time', async () => {
    const gateway = await loadGateway();
    await Promise.all([gateway.initialize(UNDER_13), gateway.initialize(UNDER_13)]);
    await gateway.initialize(UNDER_13);
    expect(fake.instance.initialize).toHaveBeenCalledOnce();
    expect(fake.instance.setRequestConfiguration).toHaveBeenCalledOnce();
  });

  it('forgets a failed start, so the next tap tries again (configuration first again)', async () => {
    const gateway = await loadGateway();
    fake.instance.initialize.mockImplementationOnce(async () => {
      fake.order.push('initialize');
      throw new Error('no network');
    });
    await expect(gateway.initialize(UNDER_13)).rejects.toThrow('no network');
    await gateway.initialize(UNDER_13);
    expect(fake.instance.initialize).toHaveBeenCalledTimes(2);
    expect(fake.order).toEqual(['setRequestConfiguration', 'initialize', 'setRequestConfiguration', 'initialize']);
  });
});

describe("Google's consent form (UMP, D10, AC30)", () => {
  it('PH (no form needed): ads may be requested', async () => {
    const gateway = await loadGateway();
    await expect(gateway.gatherConsent(ADULT)).resolves.toEqual({ canRequestAds: true });
    expect(fake.sdk.AdsConsent.gatherConsent).toHaveBeenCalledOnce();
  });

  it('a yes is kept for the rest of the app session: the form is not asked for again', async () => {
    const gateway = await loadGateway();
    await gateway.gatherConsent(ADULT);
    await gateway.gatherConsent(ADULT);
    expect(fake.sdk.AdsConsent.gatherConsent).toHaveBeenCalledOnce();
  });

  it('EEA declined or pending: no ads, and the next Watch tap asks again (the choices are offered again)', async () => {
    const gateway = await loadGateway();
    fake.sdk.AdsConsent.gatherConsent.mockResolvedValue({ canRequestAds: false });
    await expect(gateway.gatherConsent(ADULT)).resolves.toEqual({ canRequestAds: false });
    await expect(gateway.gatherConsent(ADULT)).resolves.toEqual({ canRequestAds: false });
    expect(fake.sdk.AdsConsent.gatherConsent).toHaveBeenCalledTimes(2);
  });

  it('asking for consent never starts the SDK', async () => {
    const gateway = await loadGateway();
    await gateway.gatherConsent(ADULT);
    expect(fake.instance.initialize).not.toHaveBeenCalled();
    expect(fake.instance.setRequestConfiguration).not.toHaveBeenCalled();
  });

  it("a form that cannot load falls back to Google's last answer: outside the EEA it does not block ads", async () => {
    const gateway = await loadGateway();
    fake.sdk.AdsConsent.gatherConsent.mockRejectedValue(new Error('no message published'));
    fake.sdk.AdsConsent.getConsentInfo.mockResolvedValue({ canRequestAds: true, privacyOptionsRequirementStatus: 'NOT_REQUIRED' });
    await expect(gateway.gatherConsent(ADULT)).resolves.toEqual({ canRequestAds: true });
  });

  it('a form that cannot load inside the EEA (no consent yet) still blocks ads', async () => {
    const gateway = await loadGateway();
    fake.sdk.AdsConsent.gatherConsent.mockRejectedValue(new Error('timeout'));
    fake.sdk.AdsConsent.getConsentInfo.mockResolvedValue({ canRequestAds: false, privacyOptionsRequirementStatus: 'REQUIRED' });
    await expect(gateway.gatherConsent(ADULT)).resolves.toEqual({ canRequestAds: false });
  });
});

describe('Settings: Ad privacy choices (D10)', () => {
  it('is required only when Google says REQUIRED', async () => {
    const gateway = await loadGateway();
    fake.sdk.AdsConsent.getConsentInfo.mockResolvedValue({ canRequestAds: true, privacyOptionsRequirementStatus: 'REQUIRED' });
    await expect(gateway.isPrivacyOptionsRequired()).resolves.toBe(true);
    fake.sdk.AdsConsent.getConsentInfo.mockResolvedValue({ canRequestAds: true, privacyOptionsRequirementStatus: 'NOT_REQUIRED' });
    await expect(gateway.isPrivacyOptionsRequired()).resolves.toBe(false);
    fake.sdk.AdsConsent.getConsentInfo.mockResolvedValue({ canRequestAds: false, privacyOptionsRequirementStatus: 'UNKNOWN' });
    await expect(gateway.isPrivacyOptionsRequired()).resolves.toBe(false);
  });

  it('never rejects: an unreadable status hides the row', async () => {
    const gateway = await loadGateway();
    fake.sdk.AdsConsent.getConsentInfo.mockRejectedValue(new Error('native module missing'));
    await expect(gateway.isPrivacyOptionsRequired()).resolves.toBe(false);
  });

  it("opens Google's privacy options form, and never starts the SDK to do it", async () => {
    const gateway = await loadGateway();
    await gateway.showPrivacyOptions();
    expect(fake.sdk.AdsConsent.showPrivacyOptionsForm).toHaveBeenCalledOnce();
    expect(fake.instance.initialize).not.toHaveBeenCalled();
  });
});

describe('the rewarded ad request (AC22)', () => {
  it('carries exactly the allow-list: non-personalized, the server token as custom data, nothing else', async () => {
    const gateway = await loadGateway();
    gateway.createRewardedAd('ca-app-pub-7865145800181709/3226392468', { customData: TOKEN });
    expect(fake.sdk.RewardedAd.createForAdRequest).toHaveBeenCalledWith('ca-app-pub-7865145800181709/3226392468', {
      requestNonPersonalizedAdsOnly: true,
      serverSideVerificationOptions: { customData: TOKEN },
    });
  });

  it('refuses to build a request around anything that is not a server token (no user id, no email)', async () => {
    const gateway = await loadGateway();
    expect(() => gateway.createRewardedAd('unit', { customData: 'ana@example.com' })).toThrow();
    expect(fake.sdk.RewardedAd.createForAdRequest).not.toHaveBeenCalled();
  });

  it('maps the SDK events onto the session, and no-fill (also mediation no-fill) apart from real faults', async () => {
    const gateway = await loadGateway();
    const session = gateway.createRewardedAd('unit', { customData: TOKEN });
    const loaded = vi.fn();
    const earned = vi.fn();
    const closed = vi.fn();
    const errors: Array<{ noFill: boolean }> = [];
    session.onLoaded(loaded);
    session.onEarnedReward(earned);
    session.onClosed(closed);
    session.onError((error) => errors.push(error));

    fake.listeners.get('rewarded_loaded')?.();
    fake.listeners.get('rewarded_earned_reward')?.({ type: 'coins', amount: 1 });
    fake.listeners.get('closed')?.();
    fake.listeners.get('error')?.({ reason: 'no-fill' });
    fake.listeners.get('error')?.({ reason: 'mediation-no-fill' });
    fake.listeners.get('error')?.({ reason: 'internal-error' });
    fake.listeners.get('error')?.(undefined);

    expect([loaded, earned, closed].map((listener) => listener.mock.calls.length)).toEqual([1, 1, 1]);
    // The earned event hands the listener nothing: the reward amount on the phone is never used (D1).
    expect(earned).toHaveBeenCalledWith();
    expect(errors).toEqual([{ noFill: true }, { noFill: true }, { noFill: false }, { noFill: false }]);
  });

  it('load, show and destroy go straight to the ad', async () => {
    const gateway = await loadGateway();
    const session = gateway.createRewardedAd('unit', { customData: TOKEN });
    session.load();
    await session.show();
    session.destroy();
    expect(fake.rewardedAd.load).toHaveBeenCalledOnce();
    expect(fake.rewardedAd.show).toHaveBeenCalledOnce();
    expect(fake.rewardedAd.destroy).toHaveBeenCalledOnce();
  });
});
