import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, OfflineError } from '@/api/errors';
import type { AdStatus, AdToken } from '@/api/pointAds';
import type { AdsGateway, RewardedAdSession } from '../adsGateway';
import { createRewardedAdFlow, GIVE_UP_AFTER_MS, LOAD_TIMEOUT_MS, POLL_EVERY_MS, SLOW_AFTER_MS, SLOW_POLL_EVERY_MS, type AdFlowDeps } from '../rewardedAdFlow';

const TOKEN: AdToken = { token: 'T'.repeat(43), expiresAt: '2026-12-07T13:00:00Z', adsLeft: 7, nextSlotAt: '2026-12-07T16:00:00Z' };

const statusWith = (over: Partial<AdStatus>): AdStatus => ({
  enabled: true,
  reason: null,
  unitsPerAd: 4,
  adsPerWindow: 7,
  windowHours: 12,
  adsLeft: 7,
  nextSlotAt: '2026-12-07T16:00:00Z',
  canWatch: true,
  balanceUnits: 568,
  sendableUnits: 568,
  bonus: null,
  ...over,
});

/** A scheduler the test winds forward by hand. */
function clock() {
  let now = 0;
  let nextId = 1;
  const pending = new Map<number, { at: number; run: () => void }>();
  return {
    now: () => now,
    setTimer: (run: () => void, ms: number) => {
      const id = nextId++;
      pending.set(id, { at: now + ms, run });
      return id;
    },
    clearTimer: (handle: unknown) => void pending.delete(handle as number),
    count: () => pending.size,
    async advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const due = [...pending.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        pending.delete(due[0]);
        now = due[1].at;
        due[1].run();
        await flush();
      }
      now = end;
    },
  };
}

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

function fakeAd() {
  const handlers: Record<string, Array<(arg?: never) => void>> = { loaded: [], earned: [], closed: [], error: [] };
  const on = (kind: string) => (listener: (arg?: never) => void) => {
    handlers[kind].push(listener);
    return () => {
      handlers[kind] = handlers[kind].filter((l) => l !== listener);
    };
  };
  const ad = {
    load: vi.fn(),
    show: vi.fn(async () => undefined),
    destroy: vi.fn(),
    onLoaded: on('loaded'),
    onEarnedReward: on('earned'),
    onClosed: on('closed'),
    onError: on('error'),
  } as unknown as RewardedAdSession;
  return {
    ad: ad as RewardedAdSession & { load: ReturnType<typeof vi.fn>; show: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn> },
    emit: (kind: string, arg?: unknown) => [...handlers[kind]].forEach((l) => l(arg as never)),
    listeners: () => Object.values(handlers).reduce((n, l) => n + l.length, 0),
  };
}

let c: ReturnType<typeof clock>;
let fake: ReturnType<typeof fakeAd>;
let gateway: AdsGateway & { gatherConsent: ReturnType<typeof vi.fn>; initialize: ReturnType<typeof vi.fn>; createRewardedAd: ReturnType<typeof vi.fn> };
type Mocked = { [K in keyof AdFlowDeps]: AdFlowDeps[K] extends (...a: never[]) => unknown ? ReturnType<typeof vi.fn> : AdFlowDeps[K] };
let deps: Mocked;

function build(over: Partial<AdFlowDeps> = {}) {
  c = clock();
  fake = fakeAd();
  gateway = {
    gatherConsent: vi.fn(async () => ({ canRequestAds: true })),
    isPrivacyOptionsRequired: vi.fn(async () => false),
    showPrivacyOptions: vi.fn(async () => undefined),
    initialize: vi.fn(async () => undefined),
    createRewardedAd: vi.fn(() => fake.ad),
  };
  deps = {
    gateway,
    adUnitId: vi.fn(() => 'dummy-rewarded-unit'),
    hasAcceptedExplainer: vi.fn(async () => true),
    rememberExplainer: vi.fn(async () => undefined),
    issueToken: vi.fn(async () => TOKEN),
    fetchStatus: vi.fn(async () => statusWith({})),
    isUnder13: () => false,
    knownBalance: vi.fn(() => 568),
    onCredited: vi.fn(),
    onRefused: vi.fn(),
    onGaveUp: vi.fn(),
    setTimer: c.setTimer,
    clearTimer: c.clearTimer,
    now: c.now,
    ...over,
  } as never;
  return createRewardedAdFlow(deps as unknown as AdFlowDeps);
}

/** Taps Watch and runs it to the point the ad is showing. */
async function toShowing(flow: ReturnType<typeof build>) {
  await flow.watch();
  fake.emit('loaded');
  await flush();
}

const credited = () => statusWith({ balanceUnits: 572, adsLeft: 6 });

beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => undefined));

describe('before anything is asked', () => {
  it('stops at the explainer until it was accepted once, with no token and no SDK', async () => {
    const flow = build({ hasAcceptedExplainer: vi.fn(async () => false) });
    await flow.watch();
    expect(flow.getState().phase).toBe('needsExplainer');
    expect(deps.issueToken).not.toHaveBeenCalled();
    expect(gateway.initialize).not.toHaveBeenCalled();
  });

  it('goes on from the explainer, remembering the answer', async () => {
    const flow = build({ hasAcceptedExplainer: vi.fn(async () => false) });
    await flow.watch();
    await flow.acceptExplainer();
    expect(deps.rememberExplainer).toHaveBeenCalledOnce();
    expect(gateway.initialize).toHaveBeenCalledOnce();
    expect(flow.getState().phase).toBe('loading');
  });

  it('"Not now" stores nothing and leaves nothing running', async () => {
    const flow = build({ hasAcceptedExplainer: vi.fn(async () => false) });
    await flow.watch();
    flow.cancel();
    expect(flow.getState().phase).toBe('idle');
    expect(deps.rememberExplainer).not.toHaveBeenCalled();
    expect(deps.issueToken).not.toHaveBeenCalled();
  });

  it('asks for the token before it starts the SDK', async () => {
    const order: string[] = [];
    const flow = build({ issueToken: vi.fn(async () => (order.push('token'), TOKEN)) });
    gateway.initialize.mockImplementation(async () => void order.push('sdk'));
    await flow.watch();
    expect(order).toEqual(['token', 'sdk']);
  });

  it('is "offline" when the token cannot be asked for, and requests no ad', async () => {
    const flow = build({ issueToken: vi.fn(async () => Promise.reject(new OfflineError())) });
    await flow.watch();
    expect(flow.getState().phase).toBe('offline');
    expect(gateway.initialize).not.toHaveBeenCalled();
    expect(gateway.createRewardedAd).not.toHaveBeenCalled();
  });

  it('is "capped" on window_cap and asks the screen to read the reset time again', async () => {
    const flow = build({ issueToken: vi.fn(async () => Promise.reject(new ApiError(429, 'window_cap', 'Seven ads.'))) });
    await flow.watch();
    expect(flow.getState().phase).toBe('capped');
    expect(deps.onRefused).toHaveBeenCalled();
    expect(gateway.initialize).not.toHaveBeenCalled();
  });

  it('is an error when ads were switched off, and tells the screen', async () => {
    const flow = build({ issueToken: vi.fn(async () => Promise.reject(new ApiError(403, 'ads_disabled', 'Off.'))) });
    await flow.watch();
    expect(flow.getState()).toMatchObject({ phase: 'error', reason: 'ads_disabled' });
    expect(deps.onRefused).toHaveBeenCalled();
  });

  it('tells a throttled token request from the server\'s own trouble', async () => {
    const throttled = build({ issueToken: vi.fn(async () => Promise.reject(new ApiError(429, 'too_many_requests', 'Slow down.'))) });
    await throttled.watch();
    expect(throttled.getState()).toMatchObject({ phase: 'error', reason: 'throttled' });
    const broken = build({ issueToken: vi.fn(async () => Promise.reject(new ApiError(500, 'server_error', 'Oops.'))) });
    await broken.watch();
    expect(broken.getState()).toMatchObject({ phase: 'error', reason: 'server_error' });
  });

  it('is an error, not a test ad, when the build has no ad unit', async () => {
    const flow = build({ adUnitId: vi.fn(() => null) });
    await flow.watch();
    expect(flow.getState()).toMatchObject({ phase: 'error', reason: 'no_ad_unit' });
    expect(deps.issueToken).not.toHaveBeenCalled();
  });

  it('asks Google for consent after the token and before the SDK starts', async () => {
    const order: string[] = [];
    const flow = build({ issueToken: vi.fn(async () => (order.push('token'), TOKEN)) });
    gateway.gatherConsent.mockImplementation(async () => (order.push('consent'), { canRequestAds: true }));
    gateway.initialize.mockImplementation(async () => void order.push('sdk'));
    await flow.watch();
    expect(order).toEqual(['token', 'consent', 'sdk']);
  });

  it('hands the audience to the consent form and the SDK start, read fresh at each tap (AC14, AC15)', async () => {
    const isUnder13 = vi.fn(() => true);
    const flow = build({ isUnder13 });
    await flow.watch();
    expect(gateway.gatherConsent).toHaveBeenLastCalledWith({ isUnder13: true });
    expect(gateway.initialize).toHaveBeenLastCalledWith({ isUnder13: true });
    flow.cancel();
    isUnder13.mockReturnValue(false);
    await flow.watch();
    expect(gateway.gatherConsent).toHaveBeenLastCalledWith({ isUnder13: false });
    expect(gateway.initialize).toHaveBeenLastCalledWith({ isUnder13: false });
  });

  it('QA reviewer-age-11-plus Q3: an under-13 SDK start that fails (the child configuration did not apply) requests no ad', async () => {
    const flow = build({ isUnder13: () => true });
    gateway.initialize.mockRejectedValueOnce(new Error('setRequestConfiguration refused'));
    await flow.watch();
    expect(gateway.initialize).toHaveBeenCalledWith({ isUnder13: true });
    expect(gateway.createRewardedAd).not.toHaveBeenCalled();
    expect(fake.ad.load).not.toHaveBeenCalled();
    expect(flow.getState()).toMatchObject({ phase: 'error', reason: 'sdk_start' });
  });

  it('stops at "consent needed" when the form was declined: no SDK, no ad request, not an error', async () => {
    const flow = build();
    gateway.gatherConsent.mockResolvedValue({ canRequestAds: false });
    await flow.watch();
    expect(flow.getState()).toMatchObject({ phase: 'consentNeeded', reason: null });
    expect(gateway.initialize).not.toHaveBeenCalled();
    expect(gateway.createRewardedAd).not.toHaveBeenCalled();
  });

  it('is an error, with no ad, when the consent step itself fails', async () => {
    const flow = build();
    gateway.gatherConsent.mockRejectedValue(new Error('no form'));
    await flow.watch();
    expect(flow.getState()).toMatchObject({ phase: 'error', reason: 'consent_error' });
    expect(gateway.createRewardedAd).not.toHaveBeenCalled();
  });

  it('never asks Google for anything when the server refuses the token (cap or ads off)', async () => {
    const flow = build({ issueToken: vi.fn(async () => Promise.reject(new ApiError(429, 'window_cap', 'Ten ads.'))) });
    await flow.watch();
    expect(gateway.gatherConsent).not.toHaveBeenCalled();
  });

  it('is an error when the SDK will not start', async () => {
    const flow = build();
    gateway.initialize.mockRejectedValue(new Error('no sdk'));
    await flow.watch();
    expect(flow.getState()).toMatchObject({ phase: 'error', reason: 'sdk_start' });
  });
});

describe('the ad', () => {
  it('is requested with the token as the only custom data, then shown when it loads', async () => {
    const flow = build();
    await toShowing(flow);
    expect(gateway.createRewardedAd).toHaveBeenCalledWith(expect.any(String), { customData: TOKEN.token });
    expect(fake.ad.show).toHaveBeenCalledOnce();
    expect(flow.getState().phase).toBe('showing');
  });

  it('gives up on an ad that does not load in 10 seconds', async () => {
    const flow = build();
    await flow.watch();
    await c.advance(LOAD_TIMEOUT_MS);
    expect(flow.getState().phase).toBe('noFill');
    expect(fake.ad.destroy).toHaveBeenCalled();
  });

  it('says no ad is ready on no-fill, and an error on anything else', async () => {
    let flow = build();
    await flow.watch();
    fake.emit('error', { noFill: true });
    expect(flow.getState().phase).toBe('noFill');

    flow = build();
    await flow.watch();
    fake.emit('error', { noFill: false });
    expect(flow.getState().phase).toBe('error');
  });

  it('is no ad ready when the ad cannot be shown', async () => {
    const flow = build();
    await flow.watch();
    fake.ad.show.mockRejectedValue(new Error('not on screen'));
    fake.emit('loaded');
    await flush();
    expect(flow.getState().phase).toBe('noFill');
  });

  it('earns nothing when it is closed before the reward, and asks the server nothing', async () => {
    const flow = build();
    await toShowing(flow);
    fake.emit('closed');
    expect(flow.getState().phase).toBe('closedEarly');
    await c.advance(GIVE_UP_AFTER_MS);
    expect(deps.fetchStatus).not.toHaveBeenCalled();
    expect(deps.onCredited).not.toHaveBeenCalled();
    expect(fake.ad.destroy).toHaveBeenCalled();
  });

  it('does not stack a second ad on a tap while one is on its way', async () => {
    const flow = build();
    await toShowing(flow);
    await flow.watch();
    expect(gateway.createRewardedAd).toHaveBeenCalledOnce();
  });
});

describe('the point landing', () => {
  it('is found by asking every 1.5 s, then handed to the screen in place', async () => {
    const flow = build();
    await toShowing(flow);
    deps.fetchStatus.mockResolvedValueOnce(statusWith({})).mockResolvedValue(credited());
    fake.emit('earned');
    expect(flow.getState().phase).toBe('confirming');

    await c.advance(POLL_EVERY_MS);
    expect(flow.getState().phase).toBe('confirming');
    await c.advance(POLL_EVERY_MS);
    expect(flow.getState()).toMatchObject({ phase: 'granted', unitsGained: 4 });
    expect(deps.onCredited).toHaveBeenCalledWith(expect.objectContaining({ balanceUnits: 572 }));
  });

  it('compares the balance, so a credit shows even when the round count did not move', async () => {
    const flow = build();
    await toShowing(flow);
    deps.fetchStatus.mockResolvedValue(statusWith({ balanceUnits: 572, adsLeft: 7 }));
    fake.emit('earned');
    await c.advance(POLL_EVERY_MS);
    expect(flow.getState().phase).toBe('granted');
  });

  it('says the point is on its way after 8 s, and keeps checking more slowly', async () => {
    const flow = build();
    await toShowing(flow);
    fake.emit('earned');
    await c.advance(SLOW_AFTER_MS + POLL_EVERY_MS);
    expect(flow.getState().phase).toBe('slow');

    deps.fetchStatus.mockResolvedValue(credited());
    await c.advance(10_000);
    expect(flow.getState().phase).toBe('granted');
  });

  it('stops asking after a minute, with no timer left', async () => {
    const flow = build();
    await toShowing(flow);
    fake.emit('earned');
    await c.advance(GIVE_UP_AFTER_MS + 10_000);
    const asked = deps.fetchStatus.mock.calls.length;
    await c.advance(60_000);
    expect(deps.fetchStatus.mock.calls.length).toBe(asked);
    expect(c.count()).toBe(0);
  });

  it('frees the button when it gives up, says why, and reads the status again', async () => {
    const flow = build();
    await toShowing(flow);
    fake.emit('earned');
    await c.advance(GIVE_UP_AFTER_MS + SLOW_POLL_EVERY_MS);
    expect(deps.onGaveUp).toHaveBeenCalledOnce();
    expect(flow.getState()).toMatchObject({ phase: 'idle', reason: 'gave_up' });

    await flow.watch();
    expect(gateway.createRewardedAd).toHaveBeenCalledTimes(2);
  });

  it('keeps the ad until it is closed even when the point lands first', async () => {
    const flow = build();
    await toShowing(flow);
    deps.fetchStatus.mockResolvedValue(credited());
    fake.emit('earned');
    await c.advance(POLL_EVERY_MS);
    expect(flow.getState().phase).toBe('granted');
    expect(fake.ad.destroy).not.toHaveBeenCalled();
    fake.emit('closed');
    expect(fake.ad.destroy).toHaveBeenCalledOnce();
    expect(flow.getState().phase).toBe('granted');
  });

  it('survives a read that fails along the way', async () => {
    const flow = build();
    await toShowing(flow);
    deps.fetchStatus.mockRejectedValueOnce(new OfflineError()).mockResolvedValue(credited());
    fake.emit('earned');
    await c.advance(POLL_EVERY_MS * 2);
    expect(flow.getState().phase).toBe('granted');
  });
});

describe('the ad bonus', () => {
  const withBonus = (over: Partial<AdStatus> = {}) => statusWith({ bonus: { adsRequired: 100, bonusUnits: 20, periodHours: 120, adsCounted: 100 }, unitsPerAd: 2, ...over });

  it('says the bonus was paid when the balance rose by the ad plus the bonus', async () => {
    const flow = build({ fetchStatus: vi.fn(async () => withBonus({ balanceUnits: 568 + 2 + 20, adsLeft: 6 })) });
    await toShowing(flow);
    fake.emit('earned');
    await c.advance(POLL_EVERY_MS);
    expect(flow.getState()).toMatchObject({ phase: 'granted', unitsGained: 2, bonusUnitsGained: 20 });
  });

  it('says nothing of a bonus when only the ad was paid', async () => {
    const flow = build({ fetchStatus: vi.fn(async () => withBonus({ balanceUnits: 568 + 2, adsLeft: 6 })) });
    await toShowing(flow);
    fake.emit('earned');
    await c.advance(POLL_EVERY_MS);
    expect(flow.getState()).toMatchObject({ phase: 'granted', unitsGained: 2, bonusUnitsGained: null });
  });
});

describe('cleaning up', () => {
  it('cancel releases the ad, every listener and every timer, and sets nothing afterwards', async () => {
    const flow = build();
    await toShowing(flow);
    fake.emit('earned');
    flow.cancel();
    expect(flow.getState().phase).toBe('idle');
    expect(fake.listeners()).toBe(0);
    expect(fake.ad.destroy).toHaveBeenCalled();
    expect(c.count()).toBe(0);

    deps.fetchStatus.mockResolvedValue(credited());
    await c.advance(GIVE_UP_AFTER_MS);
    expect(deps.onCredited).not.toHaveBeenCalled();
    expect(flow.getState().phase).toBe('idle');
  });

  it('detach (unmount) does the same, and tells no one', async () => {
    const flow = build();
    const seen = vi.fn();
    flow.subscribe(seen);
    await toShowing(flow);
    const before = seen.mock.calls.length;
    flow.detach();
    fake.emit('earned');
    fake.emit('closed');
    await c.advance(GIVE_UP_AFTER_MS);
    expect(seen.mock.calls.length).toBe(before);
    expect(fake.listeners()).toBe(0);
    expect(c.count()).toBe(0);
  });

  it('an answer that arrives after the screen left is dropped', async () => {
    let release: (t: AdToken) => void = () => undefined;
    const flow = build({ issueToken: vi.fn(() => new Promise<AdToken>((resolve) => (release = resolve))) });
    const watching = flow.watch();
    await flush();
    flow.detach();
    release(TOKEN);
    await watching;
    expect(gateway.initialize).not.toHaveBeenCalled();
  });

  it('works again once attached (React runs an effect twice in development)', async () => {
    const flow = build();
    flow.detach();
    flow.attach();
    await flow.watch();
    expect(gateway.initialize).toHaveBeenCalledOnce();
  });
});
