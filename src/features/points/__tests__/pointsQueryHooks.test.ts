import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PointPack } from '@/api/purchases';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/api/auth', () => ({ fetchMe: vi.fn() }));
vi.mock('@/api/purchases', () => ({ listProducts: vi.fn() }));
const fakes = vi.hoisted(() => ({ applyServerBalance: (() => undefined) as (balance: number, sendable?: number) => void }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ applyServerBalance: fakes.applyServerBalance }) }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { emitAppState } = await import('@/testing/reactNativeStub');
const { OfflineError, RequestCancelledError } = await import('@/api/errors');
const { fetchMe } = await import('@/api/auth');
const { listProducts } = await import('@/api/purchases');
const { invalidateQueries } = await import('@/lib/query');
const { clearProductsCache } = await import('../productsCache');
const { useCheapestPackPrice } = await import('../hooks/useCheapestPackPrice');
const { useProductsQuery } = await import('../hooks/useProductsQuery');
const { useSendableLoad } = await import('../send/useSendableLoad');

const products = vi.mocked(listProducts);
const readMe = vi.mocked(fetchMe);
type Me = Awaited<ReturnType<typeof fetchMe>>;
const ME = { balanceUnits: 572, sendableUnits: 568 } as Me;
const pack = (id: number, points: number, pesos: number): PointPack => ({ id, storeProductId: `reviewer_points_${points}`, points, units: points * 4, priceCentavos: pesos * 100 });
const PACKS = [pack(1, 50, 49), pack(2, 120, 99)];

/** Like src/api/client.ts: an aborted request rejects as cancelled. */
function holdUntilAborted<T>(): (signal?: AbortSignal) => Promise<T> {
  return (signal) => new Promise<T>((_resolve, reject) => signal?.addEventListener('abort', () => reject(new RequestCancelledError())));
}

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  clearProductsCache();
  fakes.applyServerBalance = vi.fn();
});

describe('useCheapestPackPrice on the query layer', () => {
  it('reads the packs once for every screen that asks, and names the cheapest', async () => {
    products.mockResolvedValue(PACKS);
    const first = renderHook(() => useCheapestPackPrice());
    const second = renderHook(() => useCheapestPackPrice());
    expect(first.result).toBeNull();
    await settle();
    expect(products).toHaveBeenCalledTimes(1);
    expect(first.result).toBe('₱49');
    expect(second.result).toBe('₱49');
    // A later screen has it at once, with no request.
    const later = renderHook(() => useCheapestPackPrice());
    expect(later.result).toBe('₱49');
    await settle();
    expect(products).toHaveBeenCalledTimes(1);
  });

  it('offline with nothing kept is null, and coming back to the front does not ask again by itself', async () => {
    products.mockRejectedValue(new OfflineError());
    const hook = renderHook(() => useCheapestPackPrice());
    await settle();
    expect(hook.result).toBeNull();
    hook.blur();
    hook.focus();
    await settle();
    expect(products).toHaveBeenCalledTimes(1);
  });

  it('closing the screen mid-read sets nothing afterwards', async () => {
    products.mockReturnValue(new Promise(() => undefined));
    const hook = renderHook(() => useCheapestPackPrice());
    hook.unmount();
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('useProductsQuery', () => {
  it('an invalidation of the products key while the screen is behind reads on focus only when it holds nothing', async () => {
    products.mockResolvedValue(PACKS);
    const hook = renderHook(() => useProductsQuery());
    await settle();
    hook.blur();
    invalidateQueries(['points', 'products']);
    hook.focus();
    await settle();
    // The session cache answers: still one request to the server.
    expect(products).toHaveBeenCalledTimes(1);
    expect(hook.result.products).toHaveLength(2);
  });
});

describe('useSendableLoad on the query layer', () => {
  it('reads once on open with no number, applies it, and shares the key with the Points tab', async () => {
    readMe.mockResolvedValue(ME);
    const hook = renderHook(() => useSendableLoad(null));
    expect(hook.result.status).toBe('loading');
    await settle();
    expect(readMe).toHaveBeenCalledTimes(1);
    expect(fakes.applyServerBalance).toHaveBeenCalledWith(572, 568);
    expect(hook.result.status).toBe('ready');
  });

  it('with a number held it asks nothing, not on the foreground either; reread asks once', async () => {
    readMe.mockResolvedValue(ME);
    const hook = renderHook(() => useSendableLoad(568));
    await settle();
    emitAppState('active');
    await settle();
    expect(readMe).not.toHaveBeenCalled();
    hook.result.reread();
    await settle();
    expect(readMe).toHaveBeenCalledTimes(1);
  });

  it('the foreground asks again only while no number is held and no read is out', async () => {
    readMe.mockImplementationOnce(holdUntilAborted()).mockResolvedValue(ME);
    renderHook(() => useSendableLoad(null));
    emitAppState('active');
    await settle();
    expect(readMe).toHaveBeenCalledTimes(1);
  });

  it('closing the screen aborts the read and sets nothing after', async () => {
    readMe.mockImplementation(holdUntilAborted());
    const hook = renderHook(() => useSendableLoad(null));
    const signal = readMe.mock.calls[0][0];
    hook.unmount();
    await settle();
    expect(signal?.aborted).toBe(true);
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
