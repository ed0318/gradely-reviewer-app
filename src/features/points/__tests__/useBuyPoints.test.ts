import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PointPack } from '@/api/purchases';
import type { PurchaseOutcome } from '../purchaseFlow';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const fakes = vi.hoisted(() => {
  const storeListeners = new Set<() => void>();
  return {
    storeListeners,
    store: {
      kind: 'dummy' as const,
      syncUser: async () => undefined,
      purchase: async () => 'purchased' as const,
      resendReceipts: async () => undefined,
      subscribeToUpdates: (listener: () => void) => {
        storeListeners.add(listener);
        return () => storeListeners.delete(listener);
      },
    },
    hasStore: true,
    points: { balanceUnits: 568 as number | null, applyServerBalance: (() => undefined) as (balance: number, sendable?: number) => void },
  };
});
vi.mock('@/api/pointStore', () => ({ getPointStore: () => (fakes.hasStore ? fakes.store : null) }));
vi.mock('@/api/purchases', () => ({ listProducts: vi.fn() }));
vi.mock('@/state/AccountProvider', () => ({ useSignedInSession: () => ({ account: { id: 'ana-1' } }) }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => fakes.points }));
vi.mock('../actions', () => ({ buyPointPack: vi.fn(), recheckStorePurchases: vi.fn(), settleStorePurchases: vi.fn(async () => null) }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { OfflineError, ApiError } = await import('@/api/errors');
const { listProducts } = await import('@/api/purchases');
const { buyPointPack, recheckStorePurchases, settleStorePurchases } = await import('../actions');
const { useBuyPoints } = await import('../hooks/useBuyPoints');
const { clearProductsCache, readCachedProducts } = await import('../productsCache');

const products = vi.mocked(listProducts);
const buy = vi.mocked(buyPointPack);
const recheck = vi.mocked(recheckStorePurchases);
const settleStore = vi.mocked(settleStorePurchases);

const pack = (id: number, points: number, pesos: number): PointPack => ({ id, storeProductId: `reviewer_points_${points}`, points, units: points * 4, priceCentavos: pesos * 100 });
const PACKS = [pack(1, 50, 49), pack(2, 120, 99), pack(3, 200, 149), pack(4, 375, 249)];

async function mountReady() {
  products.mockResolvedValue(PACKS);
  const hook = renderHook(() => useBuyPoints());
  await settle();
  return hook;
}

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  clearProductsCache();
  fakes.hasStore = true;
  fakes.storeListeners.clear();
  fakes.points.balanceUnits = 568;
});

describe('the packs', () => {
  it('lists the server packs and picks Best value by price per point (AC15)', async () => {
    const hook = await mountReady();
    expect(hook.result.productsStatus).toBe('ready');
    expect(hook.result.bestValueStoreProductId).toBe('reviewer_points_375');
    expect(hook.result.chosen?.storeProductId).toBe('reviewer_points_375');
    expect(hook.result.itemsInChosenPack).toBe(1500);
  });

  it('keeps a pack picked by hand', async () => {
    const hook = await mountReady();
    hook.result.pickProduct('reviewer_points_50');
    expect(hook.result.chosen?.points).toBe(50);
    expect(hook.result.itemsInChosenPack).toBe(200);
  });

  it('opened offline: shows offline, then asks again once when the tab is back in front', async () => {
    products.mockRejectedValueOnce(new OfflineError()).mockRejectedValueOnce(new OfflineError()).mockResolvedValue(PACKS);
    const hook = renderHook(() => useBuyPoints());
    await settle();
    expect(hook.result.productsStatus).toBe('offline');

    hook.blur();
    hook.focus();
    await settle();
    // Still offline: asked once more, no retry loop.
    expect(products).toHaveBeenCalledTimes(2);
    expect(hook.result.productsStatus).toBe('offline');

    // Try again keeps the offline panel up, its button busy, until the answer comes.
    hook.result.retryProducts();
    expect(hook.result.productsStatus).toBe('offline');
    expect(hook.result.productsRetryPhase).toBe('retrying');
    await settle();
    expect(products).toHaveBeenCalledTimes(3);
    expect(hook.result.productsStatus).toBe('ready');
    expect(hook.result.productsRetryPhase).toBe('idle');
  });

  it('Try again that is still offline keeps the message and says so; the next one can succeed', async () => {
    products.mockRejectedValueOnce(new OfflineError()).mockRejectedValueOnce(new OfflineError()).mockResolvedValue(PACKS);
    const hook = renderHook(() => useBuyPoints());
    await settle();
    expect(hook.result.productsRetryPhase).toBe('idle');

    hook.result.retryProducts();
    expect(hook.result.productsRetryPhase).toBe('retrying');
    await settle();
    expect(hook.result.productsStatus).toBe('offline');
    expect(hook.result.productsRetryPhase).toBe('failedAgain');

    hook.result.retryProducts();
    expect(hook.result.productsRetryPhase).toBe('retrying');
    await settle();
    expect(hook.result.productsStatus).toBe('ready');
    expect(hook.result.products).toHaveLength(4);
  });

  it('shows error (not offline) for a server failure', async () => {
    products.mockRejectedValue(new ApiError(500, 'server_error', 'boom'));
    const hook = renderHook(() => useBuyPoints());
    await settle();
    expect(hook.result.productsStatus).toBe('error');
  });

  it('the screen closing mid-read sets nothing after; the answer is still kept for the next screen', async () => {
    const answer = deferred<PointPack[]>();
    products.mockReturnValue(answer.promise);
    const hook = renderHook(() => useBuyPoints());
    hook.unmount();
    answer.resolve(PACKS);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
    expect(readCachedProducts()).toEqual(PACKS);
  });

  it('AC17: a second visit shows the packs from the session cache with no request', async () => {
    const first = await mountReady();
    first.unmount();
    expect(products).toHaveBeenCalledTimes(1);

    const second = renderHook(() => useBuyPoints());
    expect(second.result.productsStatus).toBe('ready');
    expect(second.result.products).toHaveLength(4);
    expect(second.result.chosen).not.toBeNull();
    await settle();
    expect(products).toHaveBeenCalledTimes(1);
  });
});

describe('the packs: Try again edge cases', () => {
  it('Try again, then the screen closes before the answer: nothing is set after unmount', async () => {
    products.mockRejectedValueOnce(new OfflineError());
    const hook = renderHook(() => useBuyPoints());
    await settle();
    const answer = deferred<PointPack[]>();
    products.mockReturnValue(answer.promise);
    hook.result.retryProducts();
    expect(hook.result.productsRetryPhase).toBe('retrying');
    hook.unmount();
    answer.resolve(PACKS);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('Try again tapped twice quickly: both share one request, and the screen shows its answer', async () => {
    products.mockRejectedValueOnce(new OfflineError());
    const hook = renderHook(() => useBuyPoints());
    await settle();
    const answer = deferred<PointPack[]>();
    products.mockReturnValue(answer.promise);
    hook.result.retryProducts();
    hook.result.retryProducts();
    answer.resolve(PACKS);
    await settle();
    expect(products).toHaveBeenCalledTimes(2);
    expect(hook.result.productsStatus).toBe('ready');
    expect(hook.result.productsRetryPhase).toBe('idle');
  });

  it('a server error on Try again is "failed again" with the error status', async () => {
    products.mockRejectedValue(new ApiError(500, 'server_error', 'Server error'));
    const hook = renderHook(() => useBuyPoints());
    await settle();
    expect(hook.result.productsStatus).toBe('error');
    hook.result.retryProducts();
    await settle();
    expect(hook.result.productsStatus).toBe('error');
    expect(hook.result.productsRetryPhase).toBe('failedAgain');
  });

  it('the automatic re-ask when the tab comes back that fails is not "failed again"', async () => {
    products.mockRejectedValue(new OfflineError());
    const hook = renderHook(() => useBuyPoints());
    await settle();
    hook.blur();
    hook.focus();
    await settle();
    expect(products).toHaveBeenCalledTimes(2);
    expect(hook.result.productsStatus).toBe('offline');
    expect(hook.result.productsRetryPhase).toBe('idle');
  });
});

describe('the calculator', () => {
  it('starts at 30 items = 7.5 points, keeps digits only, and steps within 1 to the exam maximum', async () => {
    const hook = await mountReady();
    expect(hook.result.pointsForItems).toBe('7.5');
    hook.result.changeItemsText('4a5');
    expect(hook.result.itemsText).toBe('45');
    hook.result.changeItemsText('');
    hook.result.stepItemsBy(-1);
    expect(hook.result.itemsText).toBe('1');
  });
});

describe('buying', () => {
  const outcomes: Array<[PurchaseOutcome, string]> = [
    [{ kind: 'added', addedUnits: 1500, balanceUnits: 2068, sendableUnits: 2068 }, 'added'],
    [{ kind: 'pending', balanceUnits: 568, sendableUnits: 568 }, 'pending'],
    [{ kind: 'cancelled' }, 'idle'],
    [{ kind: 'offline' }, 'offline'],
    [{ kind: 'failed', message: 'Something went wrong. Nothing was bought. Try again.' }, 'failed'],
  ];

  it.each(outcomes)('shows %o as %s', async (outcome, shown) => {
    buy.mockResolvedValue(outcome);
    const hook = await mountReady();
    await hook.result.buy();
    expect(hook.result.purchase.kind).toBe(shown);
  });

  it('buys the chosen pack for the signed-in account', async () => {
    buy.mockResolvedValue({ kind: 'cancelled' });
    const hook = await mountReady();
    await hook.result.buy();
    expect(buy).toHaveBeenCalledWith(expect.objectContaining({ storeProductId: 'reviewer_points_375' }), 'ana-1', expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  // Two taps delivered before the screen re-renders as busy (the same tap handler twice).
  it('starts one purchase on a double tap on Buy', async () => {
    const answer = deferred<PurchaseOutcome>();
    buy.mockReturnValue(answer.promise);
    const hook = await mountReady();
    const tap = hook.result.buy;
    void tap();
    void tap();
    expect(buy).toHaveBeenCalledTimes(1);
    answer.resolve({ kind: 'cancelled' });
    await settle();
  });

  it('ignores a second tap once the screen shows it working', async () => {
    const answer = deferred<PurchaseOutcome>();
    buy.mockReturnValue(answer.promise);
    const hook = await mountReady();
    void hook.result.buy();
    expect(hook.result.purchase.kind).toBe('working');
    void hook.result.buy();
    expect(buy).toHaveBeenCalledTimes(1);
    answer.resolve({ kind: 'cancelled' });
    await settle();
  });

  it('aborts the confirmation and sets nothing when the screen closes mid-purchase', async () => {
    let signal: AbortSignal | undefined;
    const answer = deferred<PurchaseOutcome>();
    buy.mockImplementation((_product, _account, handlers) => {
      signal = handlers.signal;
      return answer.promise;
    });
    const hook = await mountReady();
    void hook.result.buy();
    hook.unmount();
    expect(signal?.aborted).toBe(true);
    answer.resolve({ kind: 'pending', balanceUnits: 568 });
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('Check again', () => {
  it('counts points that arrived by the balance rising, even when the refresh added none itself', async () => {
    buy.mockResolvedValue({ kind: 'pending', balanceUnits: 568 });
    recheck.mockResolvedValue({ addedUnits: 0, addedPurchaseCount: 0, balanceUnits: 768 });
    const hook = await mountReady();
    await hook.result.buy();
    const checking = hook.result.checkAgain();
    expect(hook.result.purchase).toEqual({ kind: 'pending', isChecking: true });
    await checking;
    expect(hook.result.purchase).toEqual({ kind: 'added', addedUnits: 200 });
  });

  it('stays pending when the server could not be reached', async () => {
    buy.mockResolvedValue({ kind: 'pending', balanceUnits: 568 });
    recheck.mockResolvedValue(null);
    const hook = await mountReady();
    await hook.result.buy();
    await hook.result.checkAgain();
    expect(hook.result.purchase).toEqual({ kind: 'pending', isChecking: false });
  });

  it('Done clears the result', async () => {
    buy.mockResolvedValue({ kind: 'added', addedUnits: 200, balanceUnits: 768 });
    const hook = await mountReady();
    await hook.result.buy();
    hook.result.dismissResult();
    expect(hook.result.purchase.kind).toBe('idle');
  });
});

describe('a purchase finished outside the screen', () => {
  it('asks the server when the store reports a change, but not while a purchase is running', async () => {
    const hook = await mountReady();
    expect(fakes.storeListeners.size).toBe(1);
    for (const listener of fakes.storeListeners) listener();
    expect(settleStore).toHaveBeenCalledTimes(1);

    buy.mockReturnValue(new Promise(() => undefined));
    void hook.result.buy();
    for (const listener of fakes.storeListeners) listener();
    expect(settleStore).toHaveBeenCalledTimes(1);
  });

  it('removes the store listener when the screen closes', async () => {
    const hook = await mountReady();
    hook.unmount();
    expect(fakes.storeListeners.size).toBe(0);
  });

  it('does nothing with the store in a build that has none', async () => {
    fakes.hasStore = false;
    const hook = await mountReady();
    expect(hook.result.store).toBeNull();
    expect(fakes.storeListeners.size).toBe(0);
  });
});
