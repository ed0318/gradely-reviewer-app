import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * T7a QA, Wave A of docs/specs/reviewer-query-layer.md: History's refocus rule, products once per
 * session across screens opened one after another, focus gating, Send's reads (A-11 to A-13), Send
 * and a charge offline (A4), and saves that must not cause a follow-up read (A-14). End to end through
 * the real hooks, the real client and the dummy server, counting the `[api]` lines.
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
// The low-points check after a send reads SQLite settings; it is not what these tests count.
vi.mock('../actions', () => ({ checkLowPoints: vi.fn(async () => undefined) }));
// expo-crypto needs the native runtime; the Send key only has to be unique here.
const keys = vi.hoisted(() => ({ count: 0 }));
vi.mock('@/lib/ids', () => ({ createId: () => `send-key-${(keys.count += 1)}` }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { emitAppState } = await import('@/testing/reactNativeStub');
const { configureMockServer, resetMockServer } = await import('@/api/mock/mockTransport');
const { setMockNetworkOffline } = await import('@/api/mock/mockNetwork');
const { signIn, updateAccountProfile } = await import('@/api/auth');
const { chargeExam } = await import('@/api/points');
const { refreshPurchases } = await import('@/api/purchases');
const { reportServerAnswered } = await import('@/api/connectivity');
const { clearProductsCache } = await import('../productsCache');
const { usePointsBalanceRead } = await import('../hooks/usePointsBalanceRead');
const { useCheapestPackPrice } = await import('../hooks/useCheapestPackPrice');
const { useProductsQuery } = await import('../hooks/useProductsQuery');
const { usePointsHistory } = await import('../hooks/usePointsHistory');
const { useSendableLoad } = await import('../send/useSendableLoad');
const { useSendPoints } = await import('../send/useSendPoints');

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
/** A charge as the New exam screen makes it: the answer's balance goes to PointsProvider. */
async function chargeAndApply(idempotencyKey: string) {
  const charging = chargeExam({ idempotencyKey, examName: 'Anatomía ñ', itemCount: 10 });
  await step();
  const charged = await charging;
  fakes.points.applyServerBalance(charged.balanceUnits, charged.sendableUnits);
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

describe('History refocus rule (A-9, A-10, plan 4.5)', () => {
  it('a charge made while History is behind gives 0 lines until it is in front, then 1, and a second return gives none', async () => {
    const history = renderHook(() => usePointsHistory());
    await step();
    takeLines();
    history.blur();

    await chargeAndApply('key-behind');
    history.rerender();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] POST \/exams\/charge 201/)]);

    history.focus();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/points\/transactions\?.*page=1.* 200/)]);
    // The charge shows at the top of the reloaded page.
    expect(history.result.rows.length).toBeGreaterThan(0);

    history.blur();
    history.focus();
    await step();
    expect(takeLines()).toEqual([]);
  });

  it('the reload after a balance change asks for the page, order and filter on screen, not page 1', async () => {
    const history = renderHook(() => usePointsHistory());
    await step();
    history.result.setSort('oldest');
    await step();
    history.result.goToNext();
    await step();
    takeLines();

    history.blur();
    await chargeAndApply('key-page');
    takeLines();
    history.focus();
    await step();
    const lines = takeLines();
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/page=2/);
    expect(lines[0]).toMatch(/sort=oldest/);
  });

  it('opened offline with the balance unchanged: coming back offline asks nothing more; after a balance change it asks once', async () => {
    setMockNetworkOffline(true);
    const history = renderHook(() => usePointsHistory());
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/FAILED/)]);

    history.blur();
    history.focus();
    await step();
    expect(takeLines()).toEqual([]);
    expect(history.result.status).toBe('offline');

    history.blur();
    fakes.points.balanceUnits = 538;
    history.rerender();
    history.focus();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/points\/transactions\?.* FAILED/)]);
  });
});

describe('products once per session (A-5, A-6, AO-5)', () => {
  it('Points tab, then the sheet, then Buy, then the Points tab again, each opened and closed in turn: one /products in all', async () => {
    const pointsTab = renderHook(() => useCheapestPackPrice());
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/products 200/)]);
    const price = pointsTab.result;
    expect(price).toMatch(/^₱\d/);
    pointsTab.unmount();

    const sheet = renderHook(() => useCheapestPackPrice());
    // Known at once, before any answer could land.
    expect(sheet.result).toBe(price);
    sheet.unmount();
    const buy = renderHook(() => useProductsQuery());
    expect(buy.result.productsStatus).toBe('ready');
    buy.blur();
    buy.focus();
    buy.unmount();
    const pointsTabAgain = renderHook(() => useCheapestPackPrice());
    await step();
    expect(pointsTabAgain.result).toBe(price);
    expect(takeLines()).toEqual([]);
  });

  it('the first screen closed before the packs arrive: the read finishes and Buy opened later asks nothing', async () => {
    const pointsTab = renderHook(() => useCheapestPackPrice());
    await vi.advanceTimersByTimeAsync(100);
    pointsTab.unmount();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/products 200/)]);
    expect(pointsTab.setsAfterUnmount).toBe(0);

    const buy = renderHook(() => useProductsQuery());
    await step();
    expect(buy.result.products.length).toBeGreaterThan(0);
    expect(takeLines()).toEqual([]);
  });

  it('a failed first use is not kept: the next use online asks once, and every use after that asks nothing', async () => {
    setMockNetworkOffline(true);
    const sheet = renderHook(() => useCheapestPackPrice());
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/products FAILED/)]);
    expect(sheet.result).toBeNull();
    sheet.unmount();

    setMockNetworkOffline(false);
    const buy = renderHook(() => useProductsQuery());
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/products 200/)]);
    buy.unmount();
    renderHook(() => useCheapestPackPrice());
    renderHook(() => useProductsQuery());
    await step();
    expect(takeLines()).toEqual([]);
  });

  it('AO-5: offline, Buy after the packs were read online this session shows them with no line', async () => {
    renderHook(() => useCheapestPackPrice()).unmount();
    await step();
    takeLines();
    setMockNetworkOffline(true);
    const buy = renderHook(() => useProductsQuery());
    await step();
    expect(takeLines()).toEqual([]);
    expect(buy.result.productsStatus).toBe('ready');
    expect(buy.result.products.length).toBeGreaterThan(0);
  });
});

describe('Points tab focus gating (plan 4.5)', () => {
  it('ten tab switches inside a minute read nothing; behind for 10 minutes reads nothing until it is in front, then once', async () => {
    const pointsTab = renderHook(() => usePointsBalanceRead());
    await step();
    takeLines();
    for (let i = 0; i < 10; i += 1) {
      pointsTab.blur();
      await vi.advanceTimersByTimeAsync(2_000);
      pointsTab.focus();
    }
    await step();
    expect(takeLines()).toEqual([]);

    pointsTab.blur();
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    await settle(50);
    expect(takeLines()).toEqual([]);
    pointsTab.focus();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/me 200/)]);
  });
});

describe('Send reads (A-11 to A-13)', () => {
  it('A-12: no number held: one /me on open and on each foreground until a number arrives, then none', async () => {
    fakes.points.sendableUnits = null;
    setMockNetworkOffline(true);
    const send = renderHook(() => useSendableLoad(fakes.points.sendableUnits));
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/me FAILED/)]);
    expect(send.result.status).toBe('offline');

    emitAppState('active');
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/me FAILED/)]);

    setMockNetworkOffline(false);
    emitAppState('active');
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] GET \/me 200/)]);
    send.rerender();
    expect(fakes.points.sendableUnits).not.toBeNull();
    expect(send.result.status).toBe('ready');

    emitAppState('active');
    send.blur();
    send.focus();
    await step();
    expect(takeLines()).toEqual([]);
  });

  it('A-11 and A-13: opened with a number, nothing; refused for more than can be sent, the refusal then one /me', async () => {
    // The phone thinks more can be sent than the server allows (568 units = 142 points).
    fakes.points.sendableUnits = 4_000;
    const send = renderHook(() => useSendPoints());
    await step();
    expect(takeLines()).toEqual([]);

    send.result.changeRecipientId('BenC4k9');
    send.result.changePointsText('500');
    void send.result.check();
    await step();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] POST \/points\/transfers\/preview 402 .*insufficient_sendable_points/), expect.stringMatching(/^\[api\] GET \/me 200/)]);
    expect(fakes.points.sendableUnits).toBe(568);
    expect(send.result.state.step).toBe('form');
  });

  it('A4: Send › Confirm offline is one FAILED line, shows the unclear state, and changes no balance; History behind reads nothing', async () => {
    const history = renderHook(() => usePointsHistory());
    await step();
    history.blur();
    const send = renderHook(() => useSendPoints());
    send.result.changeRecipientId('BenC4k9');
    send.result.changePointsText('5');
    void send.result.check();
    await step();
    expect(send.result.state.step).toBe('confirm');
    takeLines();

    setMockNetworkOffline(true);
    void send.result.send();
    await step();
    expect(takeLines()).toEqual([expect.stringMatching(/^\[api\] POST \/points\/transfers FAILED/)]);
    expect(send.result.state.confirmProblem).toBe('unclear');
    expect(fakes.points.balanceUnits).toBe(568);
    expect(fakes.points.sendableUnits).toBe(568);

    history.focus();
    await step();
    expect(takeLines()).toEqual([]);
  });
});

describe('A-14: saves update in place with no follow-up read', () => {
  it('charge, purchase check and profile save with the Points tab in front and History behind: only their own lines', async () => {
    const pointsTab = renderHook(() => usePointsBalanceRead());
    const history = renderHook(() => usePointsHistory());
    await step();
    history.blur();
    takeLines();

    await chargeAndApply('key-a14');
    void refreshPurchases();
    await step();
    void updateAccountProfile({ firstName: 'Niño', lastName: 'Dela Cruz' });
    await step();
    pointsTab.rerender();
    await step();
    const lines = takeLines();
    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatch(/^\[api\] POST \/exams\/charge 201/);
    expect(lines[1]).toMatch(/^\[api\] POST \/purchases\/refresh 200/);
    expect(lines[2]).toMatch(/^\[api\] PATCH \/me 200/);
    expect(fakes.points.balanceUnits).toBe(558);
    expect(pointsTab.result.phase).toBe('ready');
  });
});
