import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * A1 to A4 for Wave A: the real hooks on the query layer, the real client and the dummy server,
 * counting the `[api]` lines each step prints. They must equal the request map in
 * docs/specs/reviewer-query-layer.md, and offline and back online must read each query once.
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
const { chargeExam } = await import('@/api/points');
const { reportServerAnswered } = await import('@/api/connectivity');
const { clearProductsCache } = await import('../productsCache');
const { usePointsBalanceRead } = await import('../hooks/usePointsBalanceRead');
const { useCheapestPackPrice } = await import('../hooks/useCheapestPackPrice');
const { useProductsQuery } = await import('../hooks/useProductsQuery');
const { usePointsHistory } = await import('../hooks/usePointsHistory');
const { useSendableLoad } = await import('../send/useSendableLoad');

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

describe('A1 online request lines equal the request map', () => {
  it('Points tab: /me on open when nothing is held, none on refocus within 60 s, one on pull or Retry, one after 60 s', async () => {
    const hook = renderHook(() => usePointsBalanceRead());
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/me 200/)]);
    expect(hook.result.phase).toBe('ready');

    hook.blur();
    hook.focus();
    await step();
    expect(takeLines()).toEqual([]);

    hook.result.refresh();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/me 200/)]);
    hook.result.reread();
    await step();
    expect(takeLines()).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(61_000);
    hook.blur();
    hook.focus();
    await step();
    expect(takeLines()).toHaveLength(1);
  });

  it('Points tab opened with a balance under a minute old asks nothing', async () => {
    fakes.points.balanceCheckedAt = Date.now() - 20_000;
    const hook = renderHook(() => usePointsBalanceRead());
    await step();
    expect(takeLines()).toEqual([]);
    expect(hook.result.phase).toBe('ready');
  });

  it('products: one /products for the Points tab, Buy and the sheet together, none for a later visit', async () => {
    renderHook(() => useCheapestPackPrice());
    renderHook(() => useProductsQuery());
    renderHook(() => useCheapestPackPrice());
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/products 200/)]);
    const buy = renderHook(() => useProductsQuery());
    await step();
    expect(takeLines()).toEqual([]);
    expect(buy.result.productsStatus).toBe('ready');
  });

  it('history: one request per open, sort, search and page, none on refocus, one after the balance changed', async () => {
    const hook = renderHook(() => usePointsHistory());
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/points\/transactions\?.*page=1.* 200/)]);
    expect(hook.result.status).toBe('ready');

    hook.result.setSort('oldest');
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/sort=oldest/)]);

    hook.result.setSearchText('Anatomy');
    await vi.advanceTimersByTimeAsync(349);
    expect(takeLines()).toEqual([]);
    await step();
    const searchLines = takeLines();
    expect(searchLines).toEqual([expect.stringMatching(/search=…/)]);
    expect(searchLines[0]).not.toContain('Anatomy');

    hook.result.goToNext();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/page=2/)]);

    hook.blur();
    hook.focus();
    await step();
    expect(takeLines()).toEqual([]);

    fakes.points.balanceUnits = 999;
    hook.rerender();
    hook.blur();
    hook.focus();
    await step();
    expect(takeLines()).toHaveLength(1);
  });

  it('Send form: nothing with a number held, one /me with none', async () => {
    renderHook(() => useSendableLoad(568));
    await step();
    expect(takeLines()).toEqual([]);
    fakes.points.sendableUnits = null;
    const hook = renderHook(() => useSendableLoad(null));
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/me 200/)]);
    expect(hook.result.status).toBe('ready');
  });
});

describe('A2 to A4 offline and back online', () => {
  it('A2: opened offline, each screen makes one FAILED line and keeps its numbers and panel', async () => {
    setMockNetworkOffline(true);
    const balance = renderHook(() => usePointsBalanceRead());
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/me FAILED/)]);
    expect(balance.result.phase).toBe('offline');
    expect(fakes.points.balanceUnits).toBe(568);

    const history = renderHook(() => usePointsHistory());
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/points\/transactions\?.* FAILED/)]);
    expect(history.result.status).toBe('offline');

    const buy = renderHook(() => useProductsQuery());
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/products FAILED/)]);
    expect(buy.result.productsStatus).toBe('offline');
  });

  it('A3: back online, the first answered request re-reads each on-screen query once and a screen behind once on focus; the next answer reads nothing', async () => {
    setMockNetworkOffline(true);
    const balance = renderHook(() => usePointsBalanceRead());
    const history = renderHook(() => usePointsHistory());
    const buy = renderHook(() => useProductsQuery());
    await step();
    expect(takeLines()).toHaveLength(3);
    history.blur();

    setMockNetworkOffline(false);
    void fetchMe();
    // The first answer comes after the dummy server's 350 ms; the re-reads it wakes take another 350 ms.
    await step();
    await step();
    const lines = takeLines();
    expect(lines).toHaveLength(3);
    expect(lines.filter((line) => line.startsWith('[api] GET /me 200'))).toHaveLength(2);
    expect(lines.filter((line) => line.startsWith('[api] GET /products 200'))).toHaveLength(1);
    expect(balance.result.phase).toBe('ready');
    expect(buy.result.productsStatus).toBe('ready');
    expect(history.result.status).toBe('offline');

    history.focus();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/points\/transactions\?.* 200/)]);
    expect(history.result.status).toBe('ready');

    void fetchMe();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/me 200/)]);
  });

  it('A3: staying offline never loops, and Retry while offline is one more FAILED line', async () => {
    setMockNetworkOffline(true);
    const buy = renderHook(() => useProductsQuery());
    await step();
    await step();
    expect(takeLines()).toHaveLength(1);
    buy.result.retryProducts();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/products FAILED/)]);
    expect(buy.result.productsRetryPhase).toBe('failedAgain');
  });

  it('A4: a charge offline is one FAILED line, applies nothing, and wakes no screen', async () => {
    const balance = renderHook(() => usePointsBalanceRead());
    await step();
    takeLines();
    setMockNetworkOffline(true);
    const charge = chargeExam({ idempotencyKey: 'key-a4', examName: 'Drill', itemCount: 30 }).catch((error: unknown) => error);
    await step();
    expect(await charge).toMatchObject({ name: 'OfflineError' });
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] POST \/exams\/charge FAILED/)]);
    expect(fakes.points.balanceUnits).toBe(568);
    expect(balance.result.phase).toBe('ready');
  });
});
