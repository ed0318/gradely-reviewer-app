import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdStatus } from '@/api/pointAds';

// The build as it ships while Earn points is off (EXPO_PUBLIC_EARN_POINTS=false).
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/Divider', () => import('@/testing/componentStubs'));
vi.mock('../earnPointsSwitch', () => ({ isEarnPointsOn: false }));

const fakes = vi.hoisted(() => ({
  points: { balanceUnits: 568 as number | null, sendableUnits: 568 as number | null, balanceCheckedAt: null as number | null, applyServerBalance: (() => undefined) as (balance: number, sendable?: number) => void },
}));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => fakes.points }));
vi.mock('@/api/pointAds', () => ({ fetchAdStatus: vi.fn() }));
vi.mock('@/api/auth', () => ({ fetchMe: vi.fn() }));
vi.mock('@/api/purchases', () => ({ listProducts: vi.fn() }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent } = await import('@/testing/elementTree');
const { OfflineError } = await import('@/api/errors');
const { fetchAdStatus } = await import('@/api/pointAds');
const { fetchMe } = await import('@/api/auth');
const { listProducts } = await import('@/api/purchases');
const { PointsActionList } = await import('../components/PointsActionList');
const { usePointsHub } = await import('../hooks/usePointsHub');
const { clearProductsCache } = await import('../productsCache');

const STATUS: AdStatus = { enabled: true, reason: null, unitsPerAd: 4, adsPerWindow: 7, windowHours: 12, adsLeft: 5, nextSlotAt: '2026-12-07T04:00:00Z', canWatch: true, balanceUnits: 572, sendableUnits: 568, bonus: null };
const handlers = { onEarn: vi.fn(), onBuy: vi.fn(), onSend: vi.fn() };

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  fakes.points = { balanceUnits: 568, sendableUnits: 568, balanceCheckedAt: null, applyServerBalance: vi.fn() };
  clearProductsCache();
  vi.mocked(listProducts).mockResolvedValue([]);
});

describe('Points tab with Earn points switched off', () => {
  it('draws no Earn row, even when the server would allow ads', () => {
    const tree = callComponent(PointsActionList, { adStatus: STATUS, isOffline: false, sendableUnits: 568, cheapestPrice: '₱49', ...handlers });
    expect(allNamed(tree, 'PointsActionRow').map((row) => row.props.title)).toEqual(['Buy points', 'Send points']);
  });

  it('reads the balance from /me and never asks for the ad status', async () => {
    vi.mocked(fetchMe).mockResolvedValue({ balanceUnits: 572, sendableUnits: 568 } as Awaited<ReturnType<typeof fetchMe>>);
    const hook = renderHook(() => usePointsHub());
    await settle();
    expect(fetchAdStatus).not.toHaveBeenCalled();
    expect(fetchMe).toHaveBeenCalledTimes(1);
    expect(fakes.points.applyServerBalance).toHaveBeenCalledWith(572, 568);
    expect(hook.result.adStatus).toBeNull();
  });

  it('marks offline but keeps the cached numbers', async () => {
    vi.mocked(fetchMe).mockRejectedValue(new OfflineError());
    const hook = renderHook(() => usePointsHub());
    await settle();
    expect(hook.result.isOffline).toBe(true);
    expect(hook.result.hasLoadFailed).toBe(false);
    expect(hook.result.balanceUnits).toBe(568);
  });
});
