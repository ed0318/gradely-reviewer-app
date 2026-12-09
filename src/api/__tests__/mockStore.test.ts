import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** The dummy store and the dummy server's ledger, driven through the real client and area files. */

const secureStore = new Map<string, string>();
vi.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => secureStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    secureStore.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    secureStore.delete(key);
  },
}));

const ANA_ID = '0b0f5d6e-1111-4222-8333-944455556666';
let savedState: unknown = null;
let idCounter = 0;

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('EXPO_PUBLIC_API_MOCK', '1');
  vi.stubEnv('EXPO_PUBLIC_API_URL', '');
  vi.stubGlobal('__DEV__', true);
  vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 400 });
  secureStore.clear();
  savedState = null;
  idCounter = 0;
  (await import('../mock/mockTransport')).configureMockServer({
    store: { load: () => savedState as never, save: (state) => (savedState = JSON.parse(JSON.stringify(state))) },
    createId: () => `mock-id-${++idCounter}`,
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** The sheet's side of the dummy store: waits for the request and answers it. */
async function buyWithDummyStore(storeProductId: string, answer: boolean) {
  const bridge = await import('../mock/mockStoreSheetBridge');
  const { dummyPointStore } = await import('../mock/mockPointStore');
  const { listProducts } = await import('../purchases');
  const product = (await listProducts()).find((candidate) => candidate.storeProductId === storeProductId);
  if (!product) throw new Error('no such pack');
  const removeSheet = bridge.registerDummyStoreSheet();
  const purchase = dummyPointStore.purchase(product, ANA_ID);
  await vi.waitFor(() => expect(bridge.getDummyStoreRequest()).not.toBeNull());
  expect(bridge.getDummyStoreRequest()).toMatchObject({ storeProductId, points: product.points });
  bridge.settleDummyStoreRequest(answer);
  const result = await purchase;
  removeSheet();
  return result;
}

describe('the dummy store', () => {
  it('"buys" a pack, and the refresh adds the right units, once', async () => {
    const { signIn } = await import('../auth');
    const { refreshPurchases } = await import('../purchases');
    await signIn('ana@example.com', 'reviewer123');

    expect(await refreshPurchases()).toEqual({ addedUnits: 0, addedPurchaseCount: 0, balanceUnits: 568, sendableUnits: 568 });
    expect(await buyWithDummyStore('reviewer_points_200', true)).toBe('purchased');
    // Paid, but not added until the server is asked.
    expect(await refreshPurchases()).toEqual({ addedUnits: 800, addedPurchaseCount: 1, balanceUnits: 1_368, sendableUnits: 1_368 });
    // Asked again, or again after the app restarts: nothing more.
    expect(await refreshPurchases()).toEqual({ addedUnits: 0, addedPurchaseCount: 0, balanceUnits: 1_368, sendableUnits: 1_368 });
    (await import('../mock/mockTransport')).resetMockServer();
    expect(await refreshPurchases()).toEqual({ addedUnits: 0, addedPurchaseCount: 0, balanceUnits: 1_368, sendableUnits: 1_368 });
  });

  it('adds a purchase left unconfirmed the next time the server is asked (killed mid-purchase)', async () => {
    const { signIn } = await import('../auth');
    const { refreshPurchases } = await import('../purchases');
    await signIn('ana@example.com', 'reviewer123');
    await buyWithDummyStore('reviewer_points_120', true);
    // The app is killed here: the server's data is on the phone, the refresh never ran.
    (await import('../mock/mockTransport')).resetMockServer();
    expect(await refreshPurchases()).toMatchObject({ addedUnits: 480, balanceUnits: 1_048 });
  });

  it('adds two purchases as two, and the same fake transaction id as one', async () => {
    const { signIn } = await import('../auth');
    const { refreshPurchases } = await import('../purchases');
    await signIn('ana@example.com', 'reviewer123');
    await buyWithDummyStore('reviewer_points_120', true);
    await buyWithDummyStore('reviewer_points_375', true);
    expect(await refreshPurchases()).toEqual({ addedUnits: 480 + 1_500, addedPurchaseCount: 2, balanceUnits: 568 + 1_980, sendableUnits: 568 + 1_980 });

    // Replaying a store transaction directly changes nothing.
    const { runOnMockServer } = await import('../mock/mockTransport');
    const { recordMockStorePurchase } = await import('../mock/mockServer');
    runOnMockServer((context) => {
      const first = context.state.storePurchases[0];
      recordMockStorePurchase(context, ANA_ID, first.storeProductId, first.storeTransactionId);
    });
    expect(await refreshPurchases()).toMatchObject({ addedUnits: 0, balanceUnits: 568 + 1_980, sendableUnits: 568 + 1_980 });
  });

  it('writes the purchase into the history as a green-side +units row', async () => {
    const { signIn } = await import('../auth');
    const { refreshPurchases } = await import('../purchases');
    const { listPointTransactions } = await import('../points');
    await signIn('ana@example.com', 'reviewer123');
    await buyWithDummyStore('reviewer_points_200', true);
    await refreshPurchases();
    const { transactions } = await listPointTransactions({ page: 1, perPage: 1 });
    expect(transactions[0]).toMatchObject({ type: 'purchase', units: 800, balanceAfterUnits: 1_368 });
  });

  it('buys nothing when cancelled in the sheet, or when no sheet is on screen', async () => {
    const { signIn } = await import('../auth');
    const { refreshPurchases } = await import('../purchases');
    const { dummyPointStore } = await import('../mock/mockPointStore');
    await signIn('ana@example.com', 'reviewer123');
    expect(await buyWithDummyStore('reviewer_points_200', false)).toBe('cancelled');
    expect(await dummyPointStore.purchase({ id: 1, storeProductId: 'reviewer_points_120', points: 120, units: 480, priceCentavos: 9_900 }, ANA_ID)).toBe('cancelled');
    expect(await refreshPurchases()).toMatchObject({ addedUnits: 0, balanceUnits: 568, sendableUnits: 568 });
  });

  it('refuses to sell outside a development build', async () => {
    vi.stubGlobal('__DEV__', false);
    vi.resetModules();
    const { dummyPointStore, isDummyStoreAvailable } = await import('../mock/mockPointStore');
    expect(isDummyStoreAvailable).toBe(false);
    await expect(dummyPointStore.purchase({ id: 1, storeProductId: 'reviewer_points_120', points: 120, units: 480, priceCentavos: 9_900 }, ANA_ID)).rejects.toMatchObject({ name: 'StoreError' });
  });
});

describe('the dummy ledger seed', () => {
  it('has 21 rows that add up to the balance, with matching running balances', async () => {
    const { createSeedState } = await import('../mock/mockState');
    const state = createSeedState();
    const sum = state.transactions.reduce((total, row) => total + row.units, 0);
    expect(state.transactions).toHaveLength(21);
    expect(sum).toBe(568);
    expect(state.users[0].balanceUnits).toBe(568);
    let running = 0;
    for (const row of state.transactions) {
      running += row.units;
      expect(row.balanceAfterUnits).toBe(running);
      expect(running).toBeGreaterThanOrEqual(0);
    }
    expect(state.transactions.filter((row) => row.type === 'purchase')).toHaveLength(2);
    const names = new Set(state.transactions.map((row) => row.examName).filter(Boolean));
    expect(names).toEqual(new Set(['Civil Service — Numerical drill', 'LET Gen Ed — English', 'Pharmacology quick check', 'Numerical drill #5']));
  });

  it('pages, sorts and filters on the server through the real area file', async () => {
    const { signIn } = await import('../auth');
    const { listPointTransactions } = await import('../points');
    await signIn('ana@example.com', 'reviewer123');

    const first = await listPointTransactions({ page: 1 });
    expect(first.transactions).toHaveLength(10);
    expect(first.pagination).toMatchObject({ total: 21, lastPage: 3, from: 1, to: 10, currentPage: 1 });
    const last = await listPointTransactions({ page: 3 });
    expect(last.transactions).toHaveLength(1);
    expect(last.pagination).toMatchObject({ from: 21, to: 21 });

    const oldest = await listPointTransactions({ page: 1, sort: 'oldest', perPage: 2 });
    expect(oldest.transactions.map((row) => row.type)).toEqual(['purchase', 'exam_charge']);
    const newest = await listPointTransactions({ page: 1, sort: 'newest', perPage: 1 });
    expect(newest.transactions[0].examName).toBe('Numerical drill #5');

    const filtered = await listPointTransactions({ page: 1, search: 'pharmacology' });
    expect(filtered.pagination).toMatchObject({ total: 6 });
    expect(filtered.transactions.every((row) => row.examName === 'Pharmacology quick check')).toBe(true);
    const none = await listPointTransactions({ page: 1, search: 'nothing like this' });
    expect(none.transactions).toEqual([]);
    expect(none.pagination).toMatchObject({ total: 0, from: null });
  });
});

describe('saved dummy data from another seed', () => {
  it('is dropped and the seed starts again, so Ben and the transfers list exist', async () => {
    const { signIn } = await import('../auth');
    const { createSeedState } = await import('../mock/mockState');
    savedState = { ...createSeedState(), version: 2, users: createSeedState().users.slice(0, 1), transfers: undefined };
    (await import('../mock/mockTransport')).resetMockServer();

    await signIn('ben@example.com', 'reviewer123');
    expect((savedState as { version: number }).version).toBe((await import('../mock/mockState')).MOCK_STATE_VERSION);
  });
});
