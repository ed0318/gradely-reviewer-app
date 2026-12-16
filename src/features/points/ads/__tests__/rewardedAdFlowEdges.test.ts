import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdStatus, AdToken } from '@/api/pointAds';
import type { AdsGateway, RewardedAdSession } from '../adsGateway';
import { createRewardedAdFlow, POLL_EVERY_MS, type AdFlowDeps } from '../rewardedAdFlow';

/**
 * Edges of "Watch an ad" not covered by rewardedAdFlow.test.ts: no request before the tap, quick double taps
 * (AC21), the consent step re-run after a decline (A-6, AC30), leaving while Google's form is up, and a bonus never
 * claimed when it cannot be proven.
 */

const TOKEN: AdToken = { token: 'T'.repeat(43), expiresAt: '2026-12-14T13:00:00Z', adsLeft: 7, nextSlotAt: null };
const statusWith = (over: Partial<AdStatus> = {}): AdStatus => ({
  enabled: true, reason: null, unitsPerAd: 2, adsPerWindow: 10, windowHours: 12, adsLeft: 7, nextSlotAt: null,
  canWatch: true, balanceUnits: 40, sendableUnits: 0, bonus: null, ...over,
});
const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => (resolve = done));
  return { promise, resolve };
}

function fakeAd() {
  const handlers: Record<string, Array<() => void>> = { loaded: [], earned: [], closed: [], error: [] };
  const on = (kind: string) => (listener: () => void) => {
    handlers[kind].push(listener);
    return () => void (handlers[kind] = handlers[kind].filter((l) => l !== listener));
  };
  const ad = { load: vi.fn(), show: vi.fn(async () => undefined), destroy: vi.fn(), onLoaded: on('loaded'), onEarnedReward: on('earned'), onClosed: on('closed'), onError: on('error') };
  return { ad: ad as unknown as RewardedAdSession, emit: (kind: string) => [...handlers[kind]].forEach((l) => l()) };
}

let timers: Array<{ at: number; run: () => void; id: number }>;
let now: number;
let fake: ReturnType<typeof fakeAd>;
let gateway: { [K in keyof AdsGateway]: ReturnType<typeof vi.fn> };
let deps: Record<string, ReturnType<typeof vi.fn>>;

function build(over: Partial<Record<keyof AdFlowDeps, unknown>> = {}) {
  timers = [];
  now = 0;
  let nextId = 1;
  fake = fakeAd();
  gateway = {
    gatherConsent: vi.fn(async () => ({ canRequestAds: true })),
    isPrivacyOptionsRequired: vi.fn(async () => false),
    showPrivacyOptions: vi.fn(async () => undefined),
    initialize: vi.fn(async () => undefined),
    createRewardedAd: vi.fn(() => fake.ad),
  };
  deps = {
    adUnitId: vi.fn(() => 'unit'),
    hasAcceptedExplainer: vi.fn(async () => true),
    rememberExplainer: vi.fn(async () => undefined),
    issueToken: vi.fn(async () => TOKEN),
    fetchStatus: vi.fn(async () => statusWith()),
    isUnder13: vi.fn(() => false),
    knownBalance: vi.fn(() => 40),
    onCredited: vi.fn(),
    onRefused: vi.fn(),
    onGaveUp: vi.fn(),
  };
  return createRewardedAdFlow({
    gateway: gateway as unknown as AdsGateway,
    ...deps,
    setTimer: (run: () => void, ms: number) => {
      const id = nextId++;
      timers.push({ at: now + ms, run, id });
      return id;
    },
    clearTimer: (handle: unknown) => void (timers = timers.filter((t) => t.id !== handle)),
    now: () => now,
    ...over,
  } as unknown as AdFlowDeps);
}

async function advance(ms: number) {
  now += ms;
  for (const due of timers.filter((t) => t.at <= now)) {
    timers = timers.filter((t) => t !== due);
    due.run();
    await flush();
  }
}

beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => undefined));

describe('nothing is asked before Watch an ad (D10 privacy order, AC23)', () => {
  it('making the flow (opening Earn) asks the server and Google nothing', () => {
    build();
    expect(Object.values(deps).filter((fn) => fn !== deps.adUnitId && fn.mock.calls.length > 0)).toEqual([]);
    expect(Object.values(gateway).every((fn) => fn.mock.calls.length === 0)).toBe(true);
  });
});

describe('quick double taps start one ad (AC21)', () => {
  it('two Watch taps while the explainer answer is still being read: one token, one ad', async () => {
    const accepted = deferred<boolean>();
    const flow = build({ hasAcceptedExplainer: vi.fn(() => accepted.promise) });
    const first = flow.watch();
    const second = flow.watch();
    accepted.resolve(true);
    await Promise.all([first, second]);
    await flush();
    expect(deps.issueToken).toHaveBeenCalledOnce();
    expect(gateway.createRewardedAd).toHaveBeenCalledOnce();
  });

  it('two taps on the explainer\'s Watch an ad: one token, one ad', async () => {
    const flow = build({ hasAcceptedExplainer: vi.fn(async () => false) });
    await flow.watch();
    expect(flow.getState().phase).toBe('needsExplainer');
    await Promise.all([flow.acceptExplainer(), flow.acceptExplainer()]);
    await flush();
    expect(deps.issueToken).toHaveBeenCalledOnce();
    expect(gateway.createRewardedAd).toHaveBeenCalledOnce();
  });

  it('a tap while the token is being asked for is ignored', async () => {
    const token = deferred<AdToken>();
    const issueToken = vi.fn(() => token.promise);
    const flow = build({ issueToken });
    const first = flow.watch();
    await flush();
    await flow.watch();
    token.resolve(TOKEN);
    await first;
    await flush();
    expect(issueToken).toHaveBeenCalledOnce();
    expect(gateway.createRewardedAd).toHaveBeenCalledOnce();
  });
});

describe('consent declined (AC30, A-6)', () => {
  it('the next Watch tap asks Google again, and only a yes starts the SDK', async () => {
    const flow = build();
    gateway.gatherConsent.mockResolvedValueOnce({ canRequestAds: false });
    await flow.watch();
    expect(flow.getState().phase).toBe('consentNeeded');
    expect(gateway.initialize).not.toHaveBeenCalled();

    await flow.watch();
    expect(gateway.gatherConsent).toHaveBeenCalledTimes(2);
    expect(gateway.initialize).toHaveBeenCalledOnce();
    expect(gateway.createRewardedAd).toHaveBeenCalledOnce();
  });

  it('a decline credits nothing and asks the server for no status', async () => {
    const flow = build();
    gateway.gatherConsent.mockResolvedValue({ canRequestAds: false });
    await flow.watch();
    await advance(POLL_EVERY_MS * 10);
    expect(deps.fetchStatus).not.toHaveBeenCalled();
    expect(deps.onCredited).not.toHaveBeenCalled();
  });

  it("leaving Earn while Google's form is up: the SDK never starts and no ad is requested afterwards", async () => {
    const consent = deferred<{ canRequestAds: boolean }>();
    const flow = build();
    gateway.gatherConsent.mockReturnValue(consent.promise);
    const watching = flow.watch();
    await flush();
    flow.detach();
    consent.resolve({ canRequestAds: true });
    await watching;
    await flush();
    expect(gateway.initialize).not.toHaveBeenCalled();
    expect(gateway.createRewardedAd).not.toHaveBeenCalled();
  });
});

describe('the bonus note is never claimed without proof (AC20)', () => {
  it('with the balance before the ad unknown, a credit shows the ad points only', async () => {
    const bonus = { adsRequired: 100, bonusUnits: 20, periodHours: 120, adsCounted: 0 };
    const flow = build({ knownBalance: vi.fn(() => undefined), fetchStatus: vi.fn(async () => statusWith({ adsLeft: 6, balanceUnits: 62, bonus })) });
    await flow.watch();
    fake.emit('loaded');
    await flush();
    fake.emit('earned');
    await advance(POLL_EVERY_MS);
    expect(flow.getState()).toMatchObject({ phase: 'granted', unitsGained: 2, bonusUnitsGained: null });
  });
});
