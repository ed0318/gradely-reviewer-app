import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdStatus } from '@/api/pointAds';

/**
 * While every ad is used, the Earn page reads the status once more when the next slot frees, so Watch comes back on its
 * own. A phone clock that runs fast must not leave it off for good (AC11, AC19): a read that is still capped re-arms.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
// One object, so the hook's callbacks keep their identity from render to render, as the real provider's do.
const points = vi.hoisted(() => ({ applyServerBalance: () => undefined }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => points }));
vi.mock('@/api/pointAds', () => ({ fetchAdStatus: vi.fn() }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { fetchAdStatus } = await import('@/api/pointAds');
const { useAdStatus } = await import('../hooks/useAdStatus');
const { SLOT_READ_GRACE_MS, STILL_CAPPED_RETRY_MS } = await import('../slotTimer');

const NOW = new Date('2026-12-13T12:00:00Z');
const status = (over: Partial<AdStatus>): AdStatus => ({
  enabled: true,
  reason: null,
  unitsPerAd: 2,
  adsPerWindow: 10,
  windowHours: 12,
  adsLeft: 10,
  nextSlotAt: null,
  canWatch: true,
  balanceUnits: 568,
  sendableUnits: 568,
  bonus: null,
  ...over,
});
const capped = (nextSlotAt: string) => status({ adsLeft: 0, reason: 'window_cap', canWatch: false, nextSlotAt });
const read = vi.mocked(fetchAdStatus);

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.clearAllMocks();
});
afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
});

describe('the capped re-enable timer', () => {
  it('reads again when the slot frees, and Watch comes back', async () => {
    read.mockResolvedValueOnce(capped('2026-12-13T12:10:00Z')).mockResolvedValueOnce(status({ adsLeft: 1 }));
    const hook = renderHook(() => useAdStatus());
    await settle();
    expect(hook.result.status?.adsLeft).toBe(0);
    await vi.advanceTimersByTimeAsync(10 * 60_000 + SLOT_READ_GRACE_MS);
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    expect(hook.result.status?.adsLeft).toBe(1);
  });

  it('keeps asking about a still-capped answer, no sooner than every 30 s (a phone clock that runs fast)', async () => {
    // The phone thinks the slot freed 5 minutes ago; the server disagrees every time.
    // A new object each read, as the API client makes.
    read.mockImplementation(async () => capped('2026-12-13T11:55:00Z'));
    const hook = renderHook(() => useAdStatus());
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(STILL_CAPPED_RETRY_MS - 1);
    expect(read).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(STILL_CAPPED_RETRY_MS);
    await settle();
    expect(read).toHaveBeenCalledTimes(3);
    expect(hook.result.status?.adsLeft).toBe(0);
  });

  it('sets no timer while an ad is free, and clears it on blur and on unmount', async () => {
    read.mockResolvedValue(capped('2026-12-13T12:10:00Z'));
    const hook = renderHook(() => useAdStatus());
    await settle();
    hook.blur();
    await vi.advanceTimersByTimeAsync(20 * 60_000);
    expect(read).toHaveBeenCalledTimes(1); // no timer runs while the screen is blurred
    hook.unmount();
    expect(vi.getTimerCount()).toBe(0);

    vi.clearAllMocks();
    read.mockResolvedValue(status({ adsLeft: 4, nextSlotAt: '2026-12-13T12:10:00Z' }));
    const free = renderHook(() => useAdStatus());
    await settle();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(60 * 60_000);
    expect(read).toHaveBeenCalledTimes(1);
    free.unmount();
  });
});
