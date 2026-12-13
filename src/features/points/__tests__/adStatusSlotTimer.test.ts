import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdStatus } from '@/api/pointAds';

/**
 * AC19: at 0 ads left the Earn screen waits for `next_slot_at`, then reads the status once, so the Watch button comes
 * back on its own. One timer, cleared on blur and unmount. AC11: the server's numbers decide, not the phone clock.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
const points = vi.hoisted(() => ({ applyServerBalance: () => undefined }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => points }));
vi.mock('@/api/pointAds', () => ({ fetchAdStatus: vi.fn() }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { fetchAdStatus } = await import('@/api/pointAds');
const { useAdStatus } = await import('../hooks/useAdStatus');
const { SLOT_READ_GRACE_MS, STILL_CAPPED_RETRY_MS } = await import('../slotTimer');

const NOW = Date.parse('2026-12-14T08:20:00Z');
const SLOT = '2026-12-14T12:00:00Z';
const WAIT_MS = Date.parse(SLOT) - NOW;

const status = (over: Partial<AdStatus> = {}): AdStatus => ({
  enabled: true,
  reason: null,
  unitsPerAd: 2,
  adsPerWindow: 10,
  windowHours: 12,
  adsLeft: 3,
  nextSlotAt: SLOT,
  canWatch: true,
  balanceUnits: 40,
  sendableUnits: 0,
  bonus: null,
  ...over,
});
const CAPPED = status({ adsLeft: 0, reason: 'window_cap', canWatch: false });
const FREED = status({ adsLeft: 1, reason: null, canWatch: true, nextSlotAt: '2026-12-14T12:02:00Z' });

const adStatus = vi.mocked(fetchAdStatus);

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
});

async function mountCapped() {
  adStatus.mockResolvedValueOnce(CAPPED);
  const hook = renderHook(() => useAdStatus());
  await settle();
  expect(hook.result.status).toEqual(CAPPED);
  return hook;
}

describe('the capped Earn screen reads again when the slot frees (AC19)', () => {
  it('asks once at next_slot_at (plus the grace), never earlier, and the button comes back', async () => {
    const hook = await mountCapped();
    adStatus.mockResolvedValueOnce(FREED);

    await vi.advanceTimersByTimeAsync(WAIT_MS);
    expect(adStatus).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(SLOT_READ_GRACE_MS);
    await settle();
    expect(adStatus).toHaveBeenCalledTimes(2);
    expect(hook.result.status).toMatchObject({ adsLeft: 1, canWatch: true });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps exactly one timer, however often the screen draws', async () => {
    const hook = await mountCapped();
    hook.rerender();
    hook.rerender();
    expect(vi.getTimerCount()).toBe(1);
  });

  it('sets no timer while ads are left', async () => {
    adStatus.mockResolvedValueOnce(status({ adsLeft: 3 }));
    renderHook(() => useAdStatus());
    await settle();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears the timer on blur: nothing is read at the slot time while another screen is on top', async () => {
    const hook = await mountCapped();
    hook.blur();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(WAIT_MS + SLOT_READ_GRACE_MS);
    expect(adStatus).toHaveBeenCalledTimes(1);
  });

  it('back in front after the slot freed: one read on focus, and no stale timer', async () => {
    const hook = await mountCapped();
    hook.blur();
    vi.setSystemTime(Date.parse(SLOT) + 60_000);
    adStatus.mockResolvedValueOnce(FREED);
    hook.focus();
    await settle();
    expect(adStatus).toHaveBeenCalledTimes(2);
    expect(hook.result.status?.adsLeft).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears the timer on unmount and sets nothing afterwards', async () => {
    const hook = await mountCapped();
    hook.unmount();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(WAIT_MS + SLOT_READ_GRACE_MS);
    expect(adStatus).toHaveBeenCalledTimes(1);
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('a phone clock that is wrong (AC11)', () => {
  it('the cap, the ads left and the slot time are whatever the server said, never worked out from the phone clock', async () => {
    vi.setSystemTime(Date.parse('2030-01-01T00:00:00Z'));
    const hook = await mountCapped();
    expect(hook.result.status).toEqual(CAPPED);
  });
});

describe('a phone clock that runs ahead (AC11, AC19)', () => {
  it('keeps asking every 30 s while the server still says capped, and Watch returns once it frees the slot', async () => {
    // The phone is two hours ahead of the server: by its clock the slot freed long ago, and the server disagrees.
    vi.setSystemTime(Date.parse(SLOT) + 2 * 60 * 60 * 1000);
    adStatus.mockImplementation(async () => status({ adsLeft: 0, reason: 'window_cap', canWatch: false }));
    const hook = renderHook(() => useAdStatus());
    await settle();
    expect(adStatus).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(STILL_CAPPED_RETRY_MS - 1);
    expect(adStatus).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await settle();
    expect(adStatus).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(STILL_CAPPED_RETRY_MS);
    await settle();
    expect(adStatus).toHaveBeenCalledTimes(3);

    adStatus.mockImplementation(async () => FREED);
    await vi.advanceTimersByTimeAsync(STILL_CAPPED_RETRY_MS);
    await settle();
    expect(hook.result.status).toMatchObject({ adsLeft: 1, canWatch: true });
    // Nothing is left to ask about once an ad is free.
    const calls = adStatus.mock.calls.length;
    await vi.advanceTimersByTimeAsync(10 * STILL_CAPPED_RETRY_MS);
    expect(adStatus).toHaveBeenCalledTimes(calls);
    expect(vi.getTimerCount()).toBe(0);
  });
});
