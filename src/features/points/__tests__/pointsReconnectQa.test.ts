import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * T7a QA, Wave A of docs/specs/reviewer-query-layer.md: the reconnect rows (QA plan 4.3, AR-1 to AR-5)
 * and unmounting with a read out, end to end through the real hooks, the real client and the dummy
 * server, counting the `[api]` lines. Complements pointsRequestLines.test.ts (T2), which covers A1 to A4's
 * main rows.
 */

vi.hoisted(() => {
  process.env.EXPO_PUBLIC_API_MOCK = '1';
  process.env.EXPO_PUBLIC_API_URL = '';
  (globalThis as { __DEV__?: boolean }).__DEV__ = true;
});
vi.mock('@/features/notices/pointNotices', () => ({ notePointEvents: vi.fn(async () => undefined) }));
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
const secureStore = vi.hoisted(() => new Map<string, string>());
vi.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => secureStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    secureStore.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    secureStore.delete(key);
  },
}));
const fakes = vi.hoisted(() => ({
  points: {
    balanceUnits: 568 as number | null,
    sendableUnits: 568 as number | null,
    balanceCheckedAt: null as number | null,
    applyServerBalance: (() => undefined) as (balance: number, sendable?: number) => void,
  },
}));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => fakes.points }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { configureMockServer, resetMockServer } = await import('@/api/mock/mockTransport');
const { setMockNetworkOffline } = await import('@/api/mock/mockNetwork');
const { signIn, fetchMe } = await import('@/api/auth');
const { reportServerAnswered } = await import('@/api/connectivity');
const { clearProductsCache } = await import('../productsCache');
const { usePointsBalanceRead } = await import('../hooks/usePointsBalanceRead');
const { useCheapestPackPrice } = await import('../hooks/useCheapestPackPrice');
const { useProductsQuery } = await import('../hooks/useProductsQuery');
const { usePointsHistory } = await import('../hooks/usePointsHistory');

let savedState: unknown = null;
let idCounter = 0;

/** The request lines printed since the last call, with the timings taken off. */
function takeLines(): string[] {
  const lines = vi.mocked(console.log).mock.calls.map((call) => String(call[0]));
  vi.mocked(console.log).mockClear();
  return lines.filter((line) => line.startsWith('[api]')).map((line) => line.replace(/ \d+ms/, ''));
}
/** Lets the dummy server's 350 ms answer, and what follows it, land. */
async function step() {
  await vi.advanceTimersByTimeAsync(400);
  await settle(50);
}

beforeEach(async () => {
  vi.useFakeTimers();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  secureStore.clear();
  savedState = null;
  idCounter = 0;
  configureMockServer({ store: { load: () => savedState as never, save: (state) => (savedState = JSON.parse(JSON.stringify(state))) }, createId: () => `mock-id-${++idCounter}` });
  resetMockServer();
  clearProductsCache();
  setMockNetworkOffline(false);
  reportServerAnswered();
  fakes.points = {
    balanceUnits: 568,
    sendableUnits: 568,
    balanceCheckedAt: null,
    applyServerBalance: (balance, sendable) => {
      fakes.points.balanceUnits = balance;
      if (sendable !== undefined) fakes.points.sendableUnits = sendable;
      fakes.points.balanceCheckedAt = Date.now();
    },
  };
  void signIn('ana@example.com', 'reviewer123');
  await step();
  takeLines();
});
afterEach(() => {
  cleanupHooks();
  setMockNetworkOffline(false);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('A3 reconnect (QA plan 4.3)', () => {
  it('AR-1: the pull that reconnects is the only Points tab line; History behind re-reads once, on focus only', async () => {
    setMockNetworkOffline(true);
    const pointsTab = renderHook(() => usePointsBalanceRead());
    await step();
    const history = renderHook(() => usePointsHistory());
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/me FAILED/), expect.stringMatching(/^\[api\] GET \/points\/transactions\?.* FAILED/)]);
    history.blur();

    setMockNetworkOffline(false);
    pointsTab.result.refresh();
    await step();
    await step();
    // The pull's own answer fired reconnect while its read was out: no second /me.
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/me 200/)]);
    expect(pointsTab.result.phase).toBe('ready');
    expect(pointsTab.result.isRefreshing).toBe(false);
    expect(history.result.status).toBe('offline');

    history.focus();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/points\/transactions\?.*page=1.* 200/)]);
    expect(history.result.status).toBe('ready');

    // AR-3: nothing more on a later answer or a later return.
    void fetchMe();
    history.blur();
    history.focus();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/me 200/)]);
  });

  it('AR-2: Buy Try again reconnects; the Points tab behind reads nothing until it is in front, then once', async () => {
    setMockNetworkOffline(true);
    const pointsTab = renderHook(() => usePointsBalanceRead());
    await step();
    pointsTab.blur();
    const buy = renderHook(() => useProductsQuery());
    await step();
    expect(takeLines()).toHaveLength(2);

    setMockNetworkOffline(false);
    buy.result.retryProducts();
    await step();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/products 200/)]);
    expect(buy.result.productsStatus).toBe('ready');
    expect(pointsTab.result.phase).toBe('offline');

    pointsTab.focus();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/me 200/)]);
    expect(pointsTab.result.phase).toBe('ready');
    pointsTab.blur();
    pointsTab.focus();
    await step();
    expect(takeLines()).toEqual([]);
  });

  it('AR-4: offline again after a reconnect waits for the next one, with no loop in between, then re-reads once', async () => {
    setMockNetworkOffline(true);
    const history = renderHook(() => usePointsHistory());
    await step();
    setMockNetworkOffline(false);
    void fetchMe();
    await step();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/FAILED/), expect.stringMatching(/^\[api\] GET \/me 200/), expect.stringMatching(/^\[api\] GET \/points\/transactions\?.* 200/)]);

    setMockNetworkOffline(true);
    history.result.retry();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/points\/transactions\?.* FAILED/)]);
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    await settle(50);
    expect(takeLines()).toEqual([]);
    expect(history.result.status).toBe('offline');
    // The rows from the good read stay under the offline panel.
    expect(history.result.rows.length).toBeGreaterThan(0);

    setMockNetworkOffline(false);
    void fetchMe();
    await step();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/me 200/), expect.stringMatching(/^\[api\] GET \/points\/transactions\?.* 200/)]);
    expect(history.result.status).toBe('ready');
  });

  it('AR-5: back online with no request made, nothing re-reads (no polling)', async () => {
    setMockNetworkOffline(true);
    const pointsTab = renderHook(() => usePointsBalanceRead());
    const history = renderHook(() => usePointsHistory());
    const buy = renderHook(() => useProductsQuery());
    await step();
    expect(takeLines()).toHaveLength(3);

    setMockNetworkOffline(false);
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    await settle(50);
    expect(takeLines()).toEqual([]);
    expect(pointsTab.result.phase).toBe('offline');
    expect(history.result.status).toBe('offline');
    expect(buy.result.productsStatus).toBe('offline');
  });

  it('two screens holding the products key both offline-failed re-read with one shared /products on reconnect', async () => {
    setMockNetworkOffline(true);
    const price = renderHook(() => useCheapestPackPrice());
    const buy = renderHook(() => useProductsQuery());
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/products FAILED/)]);
    expect(price.result).toBeNull();

    setMockNetworkOffline(false);
    void fetchMe();
    await step();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/me 200/), expect.stringMatching(/^\[api\] GET \/products 200/)]);
    expect(price.result).toMatch(/^₱\d/);
    expect(buy.result.productsStatus).toBe('ready');
  });
});

describe('unmount with a read out (rule 7, end to end)', () => {
  it('closing the Points tab mid-read cancels /me, applies no balance and sets nothing', async () => {
    fakes.points.balanceUnits = 100;
    const pointsTab = renderHook(() => usePointsBalanceRead());
    await vi.advanceTimersByTimeAsync(100);
    pointsTab.unmount();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/me FAILED.*cancelled/)]);
    expect(fakes.points.balanceUnits).toBe(100);
    expect(pointsTab.setsAfterUnmount).toBe(0);
  });

  it('closing History mid-page cancels the request and sets nothing', async () => {
    const history = renderHook(() => usePointsHistory());
    await step();
    takeLines();
    history.result.goToNext();
    await vi.advanceTimersByTimeAsync(100);
    history.unmount();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/points\/transactions\?.*page=2.* FAILED.*cancelled/)]);
    expect(history.setsAfterUnmount).toBe(0);
  });

  it('a closed screen that had failed offline does not read on reconnect', async () => {
    setMockNetworkOffline(true);
    const history = renderHook(() => usePointsHistory());
    const pointsTab = renderHook(() => usePointsBalanceRead());
    await step();
    takeLines();
    history.unmount();
    pointsTab.unmount();

    setMockNetworkOffline(false);
    void fetchMe();
    await step();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/me 200/)]);
    expect(history.setsAfterUnmount).toBe(0);
    expect(pointsTab.setsAfterUnmount).toBe(0);
  });

  it('closing History while its reconnect re-read is out cancels it and sets nothing', async () => {
    setMockNetworkOffline(true);
    const history = renderHook(() => usePointsHistory());
    await step();
    setMockNetworkOffline(false);
    void fetchMe();
    // /me answers at 350 ms and wakes the re-read; close the screen before that one answers.
    await vi.advanceTimersByTimeAsync(400);
    await settle(50);
    history.unmount();
    await step();
    expect(takeLines()).toEqual([
      expect.stringMatching(/FAILED/),
      expect.stringMatching(/^\[api\] GET \/me 200/),
      expect.stringMatching(/^\[api\] GET \/points\/transactions\?.* FAILED.*cancelled/),
    ]);
    expect(history.setsAfterUnmount).toBe(0);
  });
});
