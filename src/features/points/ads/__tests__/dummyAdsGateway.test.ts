import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MockState } from '@/api/mock/mockState';

/**
 * The dummy ad gateway, the fake-ad bridge and the dummy server together: what
 * a tester sees on the Earn screen with the dummy API (AC8, AC9, AC12, AC14).
 * Time is faked and wound by hand, so nothing here waits for real.
 */

vi.mock('react-native', () => import('@/testing/reactNativeStub'));

const secureStore = new Map<string, string>();
vi.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => secureStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    secureStore.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    secureStore.delete(key);
  },
}));

const NOW = new Date('2026-12-07T05:00:00Z');
let savedState: MockState | null = null;
let idCounter = 0;

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('EXPO_PUBLIC_API_MOCK', '1');
  vi.stubEnv('EXPO_PUBLIC_API_URL', '');
  vi.stubGlobal('__DEV__', true);
  vi.useFakeTimers({ now: NOW });
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  secureStore.clear();
  savedState = null;
  idCounter = 0;
  (await import('@/api/mock/mockTransport')).configureMockServer({
    store: { load: () => savedState, save: (state) => (savedState = JSON.parse(JSON.stringify(state)) as MockState) },
    createId: () => `mock-id-${++idCounter}`,
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function loadModules() {
  const gatewayModule = await import('../dummyAdsGateway');
  const bridge = await import('@/api/mock/mockAdSheetBridge');
  const adMode = await import('@/api/mock/mockAdMode');
  const transport = await import('@/api/mock/mockTransport');
  const mockAds = await import('@/api/mock/mockAds');
  const { ANA_ID } = await import('@/api/mock/mockState');

  /** A copy of Ana as the server holds her now (the live object changes under the test). */
  const ana = () => ({ ...transport.runOnMockServer((context) => context.state.users.find((user) => user.id === ANA_ID)!) });
  const adStatus = () =>
    transport.runOnMockServer((context) => (mockAds.readMockAdStatus(context, ana()).body as { result: { ads_left: number; balance_units: number; sendable_units: number } }).result);
  const issueToken = () =>
    transport.runOnMockServer((context) => (mockAds.issueMockAdToken(context, ana()).body as { result: { token: string } }).result.token);
  const tokenRecord = (token: string) => transport.runOnMockServer((context) => context.state.adTokens.find((candidate) => candidate.token === token)!);
  const adRows = () => transport.runOnMockServer((context) => context.state.transactions.filter((row) => row.userId === ANA_ID && row.type === 'ad_reward'));

  return { ...gatewayModule, bridge, adMode, ana, adStatus, issueToken, tokenRecord, adRows };
}

/** A session with a spy on each of its events, in the order they fire. */
function watchSession(session: import('../adsGateway').RewardedAdSession) {
  const events: string[] = [];
  const offs = [
    session.onLoaded(() => events.push('loaded')),
    session.onEarnedReward(() => events.push('earned')),
    session.onClosed(() => events.push('closed')),
    session.onError((error) => events.push(error.noFill ? 'noFill' : 'error')),
  ];
  return { events, off: () => offs.forEach((off) => off()) };
}

describe('loading a dummy ad', () => {
  it('reports loaded after the load pause when the dev switch says "Plays"', async () => {
    const env = await loadModules();
    const session = env.dummyAdsGateway.createRewardedAd('dummy-rewarded-unit', { customData: env.issueToken() });
    const { events } = watchSession(session);

    session.load();
    await vi.advanceTimersByTimeAsync(399);
    expect(events).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(events).toEqual(['loaded']);
  });

  it('AC12: "No ad ready" fails the load as no-fill, credits nothing and leaves the round untouched', async () => {
    const env = await loadModules();
    env.adMode.setMockAdMode('none');
    const token = env.issueToken();
    const before = env.adStatus();
    const session = env.dummyAdsGateway.createRewardedAd('dummy-rewarded-unit', { customData: token });
    const { events } = watchSession(session);

    session.load();
    await vi.advanceTimersByTimeAsync(10_000);

    expect(events).toEqual(['noFill']);
    expect(env.adStatus()).toEqual(before);
    expect(env.tokenRecord(token).consumedAt).toBeNull();
    expect(env.adRows()).toHaveLength(0);
  });

  it('ignores the "No ad ready" switch outside a development build', async () => {
    vi.stubGlobal('__DEV__', false);
    vi.resetModules();
    const adMode = await import('@/api/mock/mockAdMode');
    adMode.setMockAdMode('none');
    expect(adMode.isMockAdAvailable).toBe(false);
    expect(adMode.getMockAdMode()).toBe('plays');
  });

  it('sends no event after destroy, and leaves no load timer behind', async () => {
    const env = await loadModules();
    const session = env.dummyAdsGateway.createRewardedAd('dummy-rewarded-unit', { customData: env.issueToken() });
    const { events } = watchSession(session);

    session.load();
    session.destroy();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(events).toEqual([]);
  });

  it('stops calling a listener once it unsubscribes', async () => {
    const env = await loadModules();
    const session = env.dummyAdsGateway.createRewardedAd('dummy-rewarded-unit', { customData: env.issueToken() });
    const { events, off } = watchSession(session);

    off();
    session.load();
    await vi.advanceTimersByTimeAsync(400);
    expect(events).toEqual([]);
  });
});

describe('showing a dummy ad', () => {
  it('refuses to show when no fake ad screen is mounted, so the flow reads it as no ad ready', async () => {
    const env = await loadModules();
    const session = env.dummyAdsGateway.createRewardedAd('dummy-rewarded-unit', { customData: env.issueToken() });
    const { events } = watchSession(session);

    await expect(session.show()).rejects.toThrow();
    expect(events).toEqual([]);
  });

  it('AC8: watched to the end, it says earned then closed, and the server adds exactly 0.5 points after the callback delay', async () => {
    const env = await loadModules();
    const removeScreen = env.bridge.registerDummyAdScreen();
    const token = env.issueToken();
    const before = env.ana();
    const session = env.dummyAdsGateway.createRewardedAd('dummy-rewarded-unit', { customData: token });
    const { events } = watchSession(session);

    const shown = session.show();
    expect(env.bridge.isDummyAdWaiting()).toBe(true);
    env.bridge.settleDummyAd('earned');
    await shown;
    expect(events).toEqual(['earned', 'closed']);

    // Not yet: the credit comes from the "ad network", not from the app.
    await vi.advanceTimersByTimeAsync(env.MOCK_SSV_DELAY_MS - 1);
    expect(env.ana().balanceUnits).toBe(before.balanceUnits);

    await vi.advanceTimersByTimeAsync(1);
    expect(env.ana()).toMatchObject({ balanceUnits: before.balanceUnits + 2, sendableUnits: before.sendableUnits });
    expect(env.adRows()).toHaveLength(1);
    expect(env.tokenRecord(token).consumedAt).not.toBeNull();
    removeScreen();
  });

  it('still credits the point when the ad is destroyed right after it was earned (the callback is the server\'s)', async () => {
    const env = await loadModules();
    const removeScreen = env.bridge.registerDummyAdScreen();
    const session = env.dummyAdsGateway.createRewardedAd('dummy-rewarded-unit', { customData: env.issueToken() });
    const before = env.ana().balanceUnits;

    const shown = session.show();
    env.bridge.settleDummyAd('earned');
    await shown;
    session.destroy();
    await vi.advanceTimersByTimeAsync(env.MOCK_SSV_DELAY_MS);

    expect(env.ana().balanceUnits).toBe(before + 2);
    removeScreen();
  });

  it('AC14: a slow credit (test hook) lands late, once', async () => {
    const env = await loadModules();
    const slow = env.createDummyAdsGateway({ ssvDelayMs: 20_000 });
    const removeScreen = env.bridge.registerDummyAdScreen();
    const session = slow.createRewardedAd('dummy-rewarded-unit', { customData: env.issueToken() });
    const before = env.ana().balanceUnits;

    const shown = session.show();
    env.bridge.settleDummyAd('earned');
    await shown;
    await vi.advanceTimersByTimeAsync(8_000);
    expect(env.ana().balanceUnits).toBe(before);
    await vi.advanceTimersByTimeAsync(12_000);
    expect(env.ana().balanceUnits).toBe(before + 2);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(env.adRows()).toHaveLength(1);
    removeScreen();
  });

  it('AC9: closed early, it says closed only, earns nothing and does not count toward the round', async () => {
    const env = await loadModules();
    const removeScreen = env.bridge.registerDummyAdScreen();
    const token = env.issueToken();
    const before = env.adStatus();
    const session = env.dummyAdsGateway.createRewardedAd('dummy-rewarded-unit', { customData: token });
    const { events } = watchSession(session);

    const shown = session.show();
    env.bridge.settleDummyAd('closed_early');
    await shown;
    await vi.advanceTimersByTimeAsync(60_000);

    expect(events).toEqual(['closed']);
    expect(env.adStatus()).toEqual(before);
    expect(env.adRows()).toHaveLength(0);
    expect(env.tokenRecord(token).consumedAt).toBeNull();
    removeScreen();
  });

  it('counts the ad closed early when the Earn screen goes away while it is open', async () => {
    const env = await loadModules();
    const removeScreen = env.bridge.registerDummyAdScreen();
    const session = env.dummyAdsGateway.createRewardedAd('dummy-rewarded-unit', { customData: env.issueToken() });
    const { events } = watchSession(session);
    const before = env.ana().balanceUnits;

    const shown = session.show();
    removeScreen();
    await shown;
    await vi.advanceTimersByTimeAsync(env.MOCK_SSV_DELAY_MS);

    expect(events).toEqual(['closed']);
    expect(env.bridge.isDummyAdWaiting()).toBe(false);
    expect(env.ana().balanceUnits).toBe(before);
  });

  it('never stacks a second fake ad on one already open', async () => {
    const env = await loadModules();
    const removeScreen = env.bridge.registerDummyAdScreen();
    const first = env.dummyAdsGateway.createRewardedAd('dummy-rewarded-unit', { customData: env.issueToken() });
    const second = env.dummyAdsGateway.createRewardedAd('dummy-rewarded-unit', { customData: env.issueToken() });
    const firstEvents = watchSession(first).events;

    const firstShown = first.show();
    await expect(second.show()).rejects.toThrow();
    env.bridge.settleDummyAd('earned');
    await firstShown;

    expect(firstEvents).toEqual(['earned', 'closed']);
    removeScreen();
  });

  it('a stray answer from the screen with nothing waiting changes nothing', async () => {
    const env = await loadModules();
    const before = env.ana().balanceUnits;
    env.bridge.settleDummyAd('earned');
    await vi.advanceTimersByTimeAsync(env.MOCK_SSV_DELAY_MS);
    expect(env.bridge.isDummyAdWaiting()).toBe(false);
    expect(env.ana().balanceUnits).toBe(before);
  });

  it('an ad earned with a token the server refuses (expired) adds nothing and does not throw', async () => {
    const env = await loadModules();
    const removeScreen = env.bridge.registerDummyAdScreen();
    const token = env.issueToken();
    const before = env.ana().balanceUnits;
    vi.setSystemTime(new Date(NOW.getTime() + 60 * 60 * 1000 + 1));
    const session = env.dummyAdsGateway.createRewardedAd('dummy-rewarded-unit', { customData: token });

    const shown = session.show();
    env.bridge.settleDummyAd('earned');
    await shown;
    await vi.advanceTimersByTimeAsync(env.MOCK_SSV_DELAY_MS);

    expect(env.ana().balanceUnits).toBe(before);
    expect(env.adRows()).toHaveLength(0);
    removeScreen();
  });
});

describe('which gateway a build gets', () => {
  it('a development build on the dummy API gets the dummy gateway and its dummy unit', async () => {
    const { getAdsGateway, getRewardedAdUnitId } = await import('../getAdsGateway');
    const { dummyAdsGateway } = await import('../dummyAdsGateway');
    expect(getAdsGateway()).toBe(dummyAdsGateway);
    expect(getRewardedAdUnitId()).toBe('dummy-rewarded-unit');
  });

  it('a release build (no __DEV__) gets no ads at all, even with the mock variable set', async () => {
    vi.stubGlobal('__DEV__', false);
    vi.resetModules();
    const { getAdsGateway, getRewardedAdUnitId } = await import('../getAdsGateway');
    const gateway = getAdsGateway();
    await expect(gateway.initialize({ isUnder13: true })).rejects.toThrow();
    expect(() => gateway.createRewardedAd('dummy-rewarded-unit', { customData: 'x' })).toThrow();
    expect(getRewardedAdUnitId()).toBeNull();
  });

  it("a development build on the real API gets Google's test unit and the AdMob gateway, never the dummy", async () => {
    vi.stubEnv('EXPO_PUBLIC_API_MOCK', '');
    vi.resetModules();
    const { getAdsGateway, getRewardedAdUnitId } = await import('../getAdsGateway');
    const { dummyAdsGateway } = await import('../dummyAdsGateway');
    expect(getRewardedAdUnitId()).toBe('ca-app-pub-3940256099942544/5224354917');
    expect(getAdsGateway()).not.toBe(dummyAdsGateway);
  });
});

describe('one "Watch an ad" end to end on the dummy API', () => {
  /** Lets the dummy server's 350 ms latency and the flow's timers run until `promise` settles. */
  async function settle<T>(promise: Promise<T>): Promise<T> {
    let isDone = false;
    void promise.finally(() => (isDone = true)).catch(() => undefined);
    for (let i = 0; i < 100 && !isDone; i++) await vi.advanceTimersByTimeAsync(100);
    return promise;
  }

  async function buildFlow() {
    const env = await loadModules();
    const { signIn } = await import('@/api/auth');
    const { fetchAdStatus, issueAdToken } = await import('@/api/pointAds');
    const { createRewardedAdFlow } = await import('../rewardedAdFlow');
    const { getAdsGateway, getRewardedAdUnitId } = await import('../getAdsGateway');
    await settle(signIn('ana@example.com', 'reviewer123'));
    const credited = vi.fn();
    const flow = createRewardedAdFlow({
      gateway: getAdsGateway(),
      adUnitId: getRewardedAdUnitId,
      hasAcceptedExplainer: async () => true,
      rememberExplainer: async () => undefined,
      issueToken: () => issueAdToken(),
      fetchStatus: () => fetchAdStatus(),
      isUnder13: () => false,
      knownBalance: () => env.ana().balanceUnits,
      onCredited: credited,
      onRefused: vi.fn(),
      onGaveUp: vi.fn(),
      setTimer: (run, ms) => setTimeout(run, ms),
      clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
      now: Date.now,
    });
    return { env, flow, credited };
  }

  it('AC8: tap, watch to the end, close: "Adding your points…" then +0.5 points, can-send unchanged', async () => {
    const { env, flow, credited } = await buildFlow();
    const removeScreen = env.bridge.registerDummyAdScreen();
    const before = env.ana();

    await settle(flow.watch());
    await vi.waitFor(async () => {
      await vi.advanceTimersByTimeAsync(100);
      expect(env.bridge.isDummyAdWaiting()).toBe(true);
    });
    expect(flow.getState().phase).toBe('showing');

    env.bridge.settleDummyAd('earned');
    await vi.advanceTimersByTimeAsync(0);
    expect(flow.getState().phase).toBe('confirming');

    // The credit lands at 1.5 s and the 1.5 s poll (plus 350 ms latency) sees it well inside 8 s.
    await vi.advanceTimersByTimeAsync(4_000);
    expect(flow.getState()).toMatchObject({ phase: 'granted', unitsGained: 2 });
    expect(credited).toHaveBeenCalledWith(expect.objectContaining({ balanceUnits: before.balanceUnits + 2, sendableUnits: before.sendableUnits, adsLeft: 9 }));
    expect(vi.getTimerCount()).toBe(0);
    removeScreen();
  });

  it('AC12: with "No ad ready", the flow says no ad is ready and the round is untouched', async () => {
    const { env, flow, credited } = await buildFlow();
    const removeScreen = env.bridge.registerDummyAdScreen();
    env.adMode.setMockAdMode('none');

    await settle(flow.watch());
    await vi.advanceTimersByTimeAsync(1_000);

    expect(flow.getState().phase).toBe('noFill');
    expect(env.adStatus().ads_left).toBe(10);
    expect(credited).not.toHaveBeenCalled();
    removeScreen();
  });

  it('AC9: closing early ends on "closed early" with no point and the round untouched', async () => {
    const { env, flow, credited } = await buildFlow();
    const removeScreen = env.bridge.registerDummyAdScreen();
    const before = env.ana().balanceUnits;

    await settle(flow.watch());
    await vi.waitFor(async () => {
      await vi.advanceTimersByTimeAsync(100);
      expect(env.bridge.isDummyAdWaiting()).toBe(true);
    });
    env.bridge.settleDummyAd('closed_early');
    await vi.advanceTimersByTimeAsync(10_000);

    expect(flow.getState().phase).toBe('closedEarly');
    expect(env.ana().balanceUnits).toBe(before);
    expect(env.adStatus().ads_left).toBe(10);
    expect(credited).not.toHaveBeenCalled();
    removeScreen();
  });
});
