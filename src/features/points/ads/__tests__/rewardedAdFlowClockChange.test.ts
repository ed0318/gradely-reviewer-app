import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdStatus, AdToken } from '@/api/pointAds';
import { monotonicNow } from '@/lib/serverClock';
import type { AdsGateway, RewardedAdSession } from '../adsGateway';
import { createRewardedAdFlow, GIVE_UP_AFTER_MS, SLOW_POLL_EVERY_MS, type AdFlowDeps } from '../rewardedAdFlow';

/**
 * The wait for the point to land counts on the monotonic clock (what `useRewardedAd` hands the flow), so a phone
 * whose date is put back while it waits still gives up after GIVE_UP_AFTER_MS, and never polls for good.
 */

const TOKEN: AdToken = { token: 'T'.repeat(43), expiresAt: '2026-12-13T13:00:00Z', adsLeft: 7, nextSlotAt: '2026-12-13T16:00:00Z' };
const STILL_WAITING = { enabled: true, reason: null, unitsPerAd: 4, adsPerWindow: 7, windowHours: 12, adsLeft: 7, nextSlotAt: null, canWatch: true, balanceUnits: 568, sendableUnits: 568, bonus: null } satisfies AdStatus;

function build() {
  const handlers: Record<string, Array<() => void>> = { loaded: [], earned: [], closed: [], error: [] };
  const on = (kind: string) => (listener: () => void) => {
    handlers[kind].push(listener);
    return () => undefined;
  };
  const ad = { load: vi.fn(), show: vi.fn(async () => undefined), destroy: vi.fn(), onLoaded: on('loaded'), onEarnedReward: on('earned'), onClosed: on('closed'), onError: on('error') };
  const gateway = {
    gatherConsent: async () => ({ canRequestAds: true }),
    isPrivacyOptionsRequired: async () => false,
    showPrivacyOptions: async () => undefined,
    initialize: async () => undefined,
    createRewardedAd: () => ad as unknown as RewardedAdSession,
  } as unknown as AdsGateway;
  const onGaveUp = vi.fn();
  const fetchStatus = vi.fn(async () => STILL_WAITING);
  const flow = createRewardedAdFlow({
    gateway,
    adUnitId: () => 'unit',
    hasAcceptedExplainer: async () => true,
    rememberExplainer: async () => undefined,
    issueToken: async () => TOKEN,
    fetchStatus,
    isUnder13: () => false,
    knownBalance: () => 568,
    onCredited: vi.fn(),
    onRefused: vi.fn(),
    onGaveUp,
    setTimer: (run, ms) => setTimeout(run, ms),
    clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
    now: monotonicNow,
  } as AdFlowDeps);
  return { flow, handlers, onGaveUp, fetchStatus };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'performance', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(Date.UTC(2026, 11, 13, 12, 0, 0));
});
afterEach(() => vi.useRealTimers());

describe('waiting for the point while the phone’s date is changed', () => {
  it.each([
    ['a day back', -24 * 60 * 60 * 1000],
    ['two days ahead', 2 * 24 * 60 * 60 * 1000],
  ])('still gives up after a minute when the clock jumps %s mid-wait', async (_, jump) => {
    const { flow, handlers, onGaveUp, fetchStatus } = build();
    await flow.watch();
    handlers.loaded.forEach((run) => run());
    await vi.advanceTimersByTimeAsync(0);
    handlers.earned.forEach((run) => run());
    await vi.advanceTimersByTimeAsync(10_000);

    vi.setSystemTime(Date.now() + jump);
    await vi.advanceTimersByTimeAsync(GIVE_UP_AFTER_MS + SLOW_POLL_EVERY_MS);

    expect(onGaveUp).toHaveBeenCalledOnce();
    expect(flow.getState()).toMatchObject({ phase: 'idle', reason: 'gave_up' });
    const asked = fetchStatus.mock.calls.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchStatus.mock.calls.length).toBe(asked);
  });
});
