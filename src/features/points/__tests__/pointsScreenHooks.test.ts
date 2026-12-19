import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdStatus } from '@/api/pointAds';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('../earnPointsSwitch', () => ({ isEarnPointsOn: true }));
vi.mock('@/api/auth', () => ({ fetchMe: vi.fn() }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const fakes = vi.hoisted(() => ({
  points: { balanceUnits: 568 as number | null, sendableUnits: 568 as number | null, balanceCheckedAt: null as number | null, applyServerBalance: (() => undefined) as (balance: number, sendable?: number) => void },
}));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => fakes.points }));
vi.mock('@/state/AccountProvider', () => ({ useSignedInSession: () => ({ account: { id: 'ana-1' } }) }));
vi.mock('@/api/pointAds', () => ({ fetchAdStatus: vi.fn() }));
vi.mock('@/api/purchases', () => ({ listProducts: vi.fn() }));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})), queueWrite: vi.fn(async (work: (database: unknown) => Promise<unknown>) => work({})) }));
vi.mock('@/db/repositories/account', () => ({ getSettings: vi.fn(), saveLowPointsAlertSettings: vi.fn(async () => undefined) }));
vi.mock('@/notifications/notificationPermission', () => ({ readNotificationPermission: vi.fn(), requestNotificationPermission: vi.fn() }));
vi.mock('@/api/mock/mockAdSheetBridge', () => ({ isDummyAdWaiting: () => false, registerDummyAdScreen: () => () => undefined, settleDummyAd: vi.fn(), subscribeToDummyAd: () => () => undefined }));
vi.mock('../actions', () => ({ syncStoreAccount: vi.fn(async () => undefined), checkPurchasesOnOpen: vi.fn(async () => undefined) }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { Alert, AccessibilityInfo, emitAppState, countAppStateListeners, lastAlertButtons } = await import('@/testing/reactNativeStub');
const { OfflineError, ApiError, RequestCancelledError } = await import('@/api/errors');
const { fetchAdStatus } = await import('@/api/pointAds');
const { listProducts } = await import('@/api/purchases');
const { getSettings, saveLowPointsAlertSettings } = await import('@/db/repositories/account');
const { readNotificationPermission, requestNotificationPermission } = await import('@/notifications/notificationPermission');
const { settleDummyAd } = await import('@/api/mock/mockAdSheetBridge');
const { syncStoreAccount, checkPurchasesOnOpen } = await import('../actions');
const { usePointsHub } = await import('../hooks/usePointsHub');
const { clearProductsCache } = await import('../productsCache');
const { useAdStatus } = await import('../hooks/useAdStatus');
const { useLowPointsAlert } = await import('../hooks/useLowPointsAlert');
const { useDummyAdCountdown } = await import('../hooks/useDummyAd');
const { usePointsHousekeeping } = await import('../hooks/usePointsHousekeeping');

const STATUS: AdStatus = { enabled: true, reason: null, unitsPerAd: 4, adsPerWindow: 7, windowHours: 12, adsLeft: 5, nextSlotAt: '2026-12-07T04:00:00Z', canWatch: true, balanceUnits: 572, sendableUnits: 568, bonus: null };
const adStatus = vi.mocked(fetchAdStatus);

/** Like src/api/client.ts: an aborted request rejects as cancelled. */
function holdUntilAborted<T>(): (signal?: AbortSignal) => Promise<T> {
  return (signal) => new Promise<T>((_resolve, reject) => signal?.addEventListener('abort', () => reject(new RequestCancelledError())));
}

afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
});
beforeEach(() => {
  vi.clearAllMocks();
  fakes.points = { balanceUnits: 568, sendableUnits: 568, balanceCheckedAt: null, applyServerBalance: vi.fn() };
  clearProductsCache();
  vi.mocked(listProducts).mockResolvedValue([]);
});

describe('usePointsHub (Points tab)', () => {
  it('shows the cached balance at once and applies the server balance read with the ad status (AC5)', async () => {
    adStatus.mockResolvedValue(STATUS);
    const hook = renderHook(() => usePointsHub());
    expect(hook.result.balanceUnits).toBe(568);
    expect(hook.result.adStatus).toBeNull();
    await settle();
    expect(hook.result.adStatus).toEqual(STATUS);
    expect(fakes.points.applyServerBalance).toHaveBeenCalledWith(572, 568);
  });

  it('marks offline but keeps the last numbers (AC5)', async () => {
    adStatus.mockRejectedValue(new OfflineError());
    const hook = renderHook(() => usePointsHub());
    await settle();
    expect(hook.result.isOffline).toBe(true);
    expect(hook.result.hasLoadFailed).toBe(false);
    expect(hook.result.balanceUnits).toBe(568);
  });

  it('keeps the status already on screen when a later read fails', async () => {
    adStatus.mockResolvedValueOnce(STATUS).mockRejectedValueOnce(new ApiError(500, 'server_error', 'boom'));
    const hook = renderHook(() => usePointsHub());
    await settle();
    hook.blur();
    hook.focus();
    await settle();
    expect(hook.result.adStatus).toEqual(STATUS);
  });

  it('says the load failed only when there is no balance to show', async () => {
    fakes.points.balanceUnits = null;
    adStatus.mockRejectedValue(new ApiError(500, 'server_error', 'boom'));
    const hook = renderHook(() => usePointsHub());
    await settle();
    expect(hook.result.hasLoadFailed).toBe(true);
  });

  it('aborts the read when the tab loses focus, and reads again on return', async () => {
    adStatus.mockImplementation(holdUntilAborted());
    const hook = renderHook(() => usePointsHub());
    const signal = adStatus.mock.calls[0][0];
    hook.blur();
    expect(signal?.aborted).toBe(true);
    hook.focus();
    expect(adStatus).toHaveBeenCalledTimes(2);
  });

  it('pull to refresh ends its spinner, and nothing is set after the screen closes', async () => {
    adStatus.mockResolvedValue(STATUS);
    const hook = renderHook(() => usePointsHub());
    await settle();
    const refreshing = hook.result.refresh();
    expect(hook.result.isRefreshing).toBe(true);
    await refreshing;
    expect(hook.result.isRefreshing).toBe(false);

    adStatus.mockImplementation(holdUntilAborted());
    void hook.result.refresh();
    hook.unmount();
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('gives the cheapest pack price for the Buy row', async () => {
    adStatus.mockResolvedValue(STATUS);
    vi.mocked(listProducts).mockResolvedValue([
      { id: 2, storeProductId: 'reviewer_points_120', points: 120, units: 480, priceCentavos: 9900 },
      { id: 1, storeProductId: 'reviewer_points_50', points: 50, units: 200, priceCentavos: 4900 },
    ]);
    const hook = renderHook(() => usePointsHub());
    await settle();
    expect(hook.result.cheapestPrice).toBe('₱49');
  });
});

describe('useAdStatus Try again (Earn page offline panel)', () => {
  it('keeps the offline phase while it asks, then loads', async () => {
    adStatus.mockRejectedValueOnce(new OfflineError()).mockResolvedValue(STATUS);
    const hook = renderHook(() => useAdStatus());
    await settle();
    expect(hook.result.phase).toBe('offline');
    expect(hook.result.retryPhase).toBe('idle');

    void hook.result.retry();
    expect(hook.result.phase).toBe('offline');
    expect(hook.result.retryPhase).toBe('retrying');
    await settle();
    expect(adStatus).toHaveBeenCalledTimes(2);
    expect(hook.result.phase).toBe('ready');
    expect(hook.result.retryPhase).toBe('idle');
  });

  it('still offline afterwards: the offline phase stays and the retry reports it failed again', async () => {
    adStatus.mockRejectedValue(new OfflineError());
    const hook = renderHook(() => useAdStatus());
    await settle();
    void hook.result.retry();
    await settle();
    expect(hook.result.phase).toBe('offline');
    expect(hook.result.retryPhase).toBe('failedAgain');
  });

  it('a plain reread (the old behaviour for other callers) still shows loading first', async () => {
    adStatus.mockRejectedValueOnce(new OfflineError()).mockResolvedValue(STATUS);
    const hook = renderHook(() => useAdStatus());
    await settle();
    void hook.result.reread();
    expect(hook.result.phase).toBe('loading');
    await settle();
    expect(hook.result.phase).toBe('ready');
  });
});

describe('useAdStatus Try again edge cases', () => {
  it('Try again, then the screen closes before the answer: the read is aborted and nothing is set', async () => {
    adStatus.mockRejectedValueOnce(new OfflineError()).mockImplementation(holdUntilAborted<AdStatus>());
    const hook = renderHook(() => useAdStatus());
    await settle();
    void hook.result.retry();
    const signal = adStatus.mock.calls[1][0];
    hook.unmount();
    await settle();
    expect(signal?.aborted).toBe(true);
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('Try again tapped twice quickly: the first read is aborted, the second answers', async () => {
    adStatus.mockRejectedValueOnce(new OfflineError()).mockImplementationOnce(holdUntilAborted<AdStatus>()).mockResolvedValue(STATUS);
    const hook = renderHook(() => useAdStatus());
    await settle();
    void hook.result.retry();
    const firstSignal = adStatus.mock.calls[1][0];
    void hook.result.retry();
    expect(firstSignal?.aborted).toBe(true);
    await settle();
    expect(hook.result.phase).toBe('ready');
    expect(hook.result.retryPhase).toBe('idle');
  });

  it('fails again, then the next Try again works: the "still" note goes away', async () => {
    adStatus.mockRejectedValueOnce(new OfflineError()).mockRejectedValueOnce(new OfflineError()).mockResolvedValue(STATUS);
    const hook = renderHook(() => useAdStatus());
    await settle();
    void hook.result.retry();
    await settle();
    expect(hook.result.retryPhase).toBe('failedAgain');
    void hook.result.retry();
    expect(hook.result.retryPhase).toBe('retrying');
    expect(hook.result.phase).toBe('offline');
    await settle();
    expect(hook.result.phase).toBe('ready');
    expect(hook.result.retryPhase).toBe('idle');
  });

  it('a server error on Try again keeps the error phase and is "failed again"', async () => {
    adStatus.mockRejectedValue(new ApiError(500, 'server_error', 'Server error'));
    const hook = renderHook(() => useAdStatus());
    await settle();
    expect(hook.result.phase).toBe('error');
    void hook.result.retry();
    expect(hook.result.phase).toBe('error');
    await settle();
    expect(hook.result.phase).toBe('error');
    expect(hook.result.retryPhase).toBe('failedAgain');
  });

  it('a read nobody asked for (screen back in front) that fails is not "failed again"', async () => {
    adStatus.mockRejectedValue(new OfflineError());
    const hook = renderHook(() => useAdStatus());
    await settle();
    hook.blur();
    hook.focus();
    await settle();
    expect(adStatus).toHaveBeenCalledTimes(2);
    expect(hook.result.retryPhase).toBe('idle');
  });
});

describe('useLowPointsAlert (Settings)', () => {
  const SETTINGS = { lowPointsAlertOn: true, lowPointsThresholdUnits: 80 };

  async function mountAlert(settings = SETTINGS) {
    vi.mocked(getSettings).mockResolvedValue(settings as never);
    const hook = renderHook(() => useLowPointsAlert());
    await settle();
    return hook;
  }

  it('shows the saved threshold in whole points: on at 20 (AC3)', async () => {
    const hook = await mountAlert();
    expect(hook.result).toMatchObject({ isLoaded: true, isOn: true, thresholdText: '20' });
  });

  it('turning it on asks the phone first and saves On only once it is allowed; a phone that will not ask saves nothing', async () => {
    vi.mocked(readNotificationPermission).mockResolvedValueOnce({ isGranted: false, canAsk: true }).mockResolvedValueOnce({ isGranted: false, canAsk: false });
    vi.mocked(requestNotificationPermission).mockResolvedValueOnce({ isGranted: true, canAsk: false });
    const hook = await mountAlert({ lowPointsAlertOn: false, lowPointsThresholdUnits: 80 });
    hook.result.toggle(true);
    await settle();
    expect(saveLowPointsAlertSettings).toHaveBeenLastCalledWith({}, { lowPointsAlertOn: true, lowPointsThresholdUnits: 80 });
    expect(requestNotificationPermission).toHaveBeenCalledTimes(1);
    hook.result.toggle(false);
    await settle();
    expect(saveLowPointsAlertSettings).toHaveBeenLastCalledWith({}, { lowPointsAlertOn: false, lowPointsThresholdUnits: 80 });
    hook.result.toggle(true);
    await settle();
    expect(requestNotificationPermission).toHaveBeenCalledTimes(1);
    expect(saveLowPointsAlertSettings).toHaveBeenCalledTimes(2);
    expect(hook.result).toMatchObject({ isOn: false, isBlocked: true });
  });

  it('keeps the threshold digits only, 4 at most, empty as 0, stored as units', async () => {
    const hook = await mountAlert();
    hook.result.saveThresholdText('5a0');
    expect(hook.result.thresholdText).toBe('50');
    await settle();
    expect(saveLowPointsAlertSettings).toHaveBeenLastCalledWith({}, { lowPointsAlertOn: true, lowPointsThresholdUnits: 200 });
    hook.result.saveThresholdText('123456');
    expect(hook.result.thresholdText).toBe('1234');
    hook.result.saveThresholdText('');
    expect(hook.result.thresholdText).toBe('0');
  });

  it('reads the setting again when Settings comes back to the front (after a restore)', async () => {
    const hook = await mountAlert();
    vi.mocked(getSettings).mockResolvedValue({ lowPointsAlertOn: false, lowPointsThresholdUnits: 40 } as never);
    hook.blur();
    hook.focus();
    await settle();
    expect(hook.result).toMatchObject({ isOn: false, thresholdText: '10' });
  });
});

describe('useDummyAdCountdown (DEV ONLY fake ad)', () => {
  beforeEach(() => vi.useFakeTimers());

  it('counts down from 15 and announces only the start and the end', async () => {
    const hook = renderHook(() => useDummyAdCountdown());
    expect(hook.result.secondsLeft).toBe(15);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(hook.result.isDone).toBe(true);
    expect(AccessibilityInfo.announceForAccessibility.mock.calls.map(([message]) => message)).toEqual(['Ad started. It ends in 15 seconds.', 'Ad finished. You can close it now.']);
  });

  it('closing early asks first and earns nothing; Keep watching changes nothing (AC9)', async () => {
    const hook = renderHook(() => useDummyAdCountdown());
    await vi.advanceTimersByTimeAsync(5_000);
    hook.result.requestClose();
    expect(Alert.alert).toHaveBeenCalledWith('Close the ad?', 'You will not get the point.', expect.any(Array));
    expect(settleDummyAd).not.toHaveBeenCalled();
    lastAlertButtons().find((button) => button.text === 'Close ad')?.onPress?.();
    expect(settleDummyAd).toHaveBeenCalledWith('closed_early');
  });

  it('counts as earned when the countdown ended behind the open confirm', async () => {
    const hook = renderHook(() => useDummyAdCountdown());
    await vi.advanceTimersByTimeAsync(14_000);
    hook.result.requestClose();
    await vi.advanceTimersByTimeAsync(2_000);
    lastAlertButtons().find((button) => button.text === 'Close ad')?.onPress?.();
    expect(settleDummyAd).toHaveBeenCalledWith('earned');
  });

  it('closes as earned straight away after the end (AC8)', async () => {
    const hook = renderHook(() => useDummyAdCountdown());
    await vi.advanceTimersByTimeAsync(15_000);
    hook.result.requestClose();
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(settleDummyAd).toHaveBeenCalledWith('earned');
  });

  it('leaves no timer running after it closes', () => {
    const hook = renderHook(() => useDummyAdCountdown());
    hook.unmount();
    expect(vi.getTimerCount()).toBe(0);
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('usePointsHousekeeping', () => {
  beforeEach(() => vi.useFakeTimers());

  it('waits 1.5 s after launch, then tells the store who is buying and checks purchases', async () => {
    renderHook(() => usePointsHousekeeping());
    await vi.advanceTimersByTimeAsync(1_499);
    expect(syncStoreAccount).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await settle();
    expect(syncStoreAccount).toHaveBeenCalledWith('ana-1');
    expect(checkPurchasesOnOpen).toHaveBeenCalledWith('ana-1', expect.any(Object), { isColdStart: true });
  });

  it('runs again when the app comes back to the front', async () => {
    renderHook(() => usePointsHousekeeping());
    emitAppState('background');
    expect(syncStoreAccount).not.toHaveBeenCalled();
    emitAppState('active');
    await settle();
    expect(syncStoreAccount).toHaveBeenCalledTimes(1);
    // Coming back is not a cold start: the purchase check keeps its ten-minute gap.
    expect(checkPurchasesOnOpen).toHaveBeenCalledWith('ana-1', expect.any(Object), { isColdStart: false });
  });

  it('on sign-out removes its listener and timer, and applies no late balance', async () => {
    const before = countAppStateListeners();
    let reportBalance: ((units: number) => void) | undefined;
    vi.mocked(checkPurchasesOnOpen).mockImplementation(async (_account, handlers) => {
      reportBalance = handlers.onBalance;
    });
    const hook = renderHook(() => usePointsHousekeeping());
    emitAppState('active');
    await settle();
    hook.unmount();
    expect(countAppStateListeners()).toBe(before);
    expect(vi.getTimerCount()).toBe(0);
    reportBalance?.(999);
    expect(fakes.points.applyServerBalance).not.toHaveBeenCalled();
  });
});
