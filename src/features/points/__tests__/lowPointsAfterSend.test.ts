import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleMockRequest, type MockContext } from '@/api/mock/mockServer';
import { ANA_ID, BEN_ID, createSeedState } from '@/api/mock/mockState';
import { creditMockAdReward } from '@/api/mock/mockAds';
import { getSettings, saveLowPointsAlerted, saveLowPointsAlertSettings } from '@/db/repositories/account';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';

/**
 * AC29: the low-points alert rings once when a send (or an exam charge) takes
 * the balance below the threshold, and re-arms when a purchase, an ad or a
 * received gift lifts it back. The balances come from the dummy server's own
 * answers, and `checkLowPoints` runs against real SQLite settings.
 *
 * This proves the rule holds for every balance a send, an ad or a gift can
 * produce. Whether the Send and Earn screens call `checkLowPoints` at all is a
 * hook concern (no renderer in this stack); see the QA script, AC29.
 */

// expo-crypto needs the native runtime; the alert's notification id only has to be unique here.
vi.mock('expo-crypto', async () => ({ randomUUID: (await import('node:crypto')).randomUUID }));

let database: TestDatabase;
vi.mock('@/db/client', () => ({
  openDatabase: async () => database,
  queueWrite: async <T,>(work: (writer: TestDatabase) => Promise<T>) => work(database),
}));

const rung: number[] = [];
let canNotify = true;
vi.mock('@/notifications/lowPointsNotification', () => ({
  showLowPointsNotification: async (balanceUnits: number) => {
    if (!canNotify) return false;
    rung.push(balanceUnits);
    return true;
  },
}));
vi.mock('@/api/pointStore', () => ({ getPointStore: () => null }));
vi.mock('expo-secure-store', () => ({ getItemAsync: async () => null, setItemAsync: async () => undefined, deleteItemAsync: async () => undefined }));

function server() {
  const state = createSeedState();
  state.tokens.ana = ANA_ID;
  state.tokens.ben = BEN_ID;
  let idCounter = 0;
  const context: MockContext = { state, createId: () => `id-${++idCounter}`, now: () => new Date('2026-12-07T05:00:00Z') };
  const call = (token: 'ana' | 'ben', method: string, path: string, body: Record<string, unknown> | null = null, query: Record<string, string> = {}) => {
    const answer = handleMockRequest(context, { method, path, query: new URLSearchParams(query), body, token });
    return (answer.body as { result: Record<string, number | string> }).result;
  };
  return {
    /** The balance the app is handed after a send (`sent.balanceUnits`). */
    send: (key: string, points: number) => Number(call('ana', 'POST', '/points/transfers', { idempotency_key: key, recipient_public_id: 'BenC4k9', points }).balance_units),
    /** The balance after one finished ad, as the ad status read reports it. */
    watchAd: (token: 'ana' | 'ben' = 'ana') => {
      const issued = call(token, 'POST', '/points/ads/tokens', { platform: 'android' });
      creditMockAdReward(context, String(issued.token));
      return Number(call(token, 'GET', '/points/ads/status', null, { platform: 'android' }).balance_units);
    },
    /** The balance after the dummy store's purchase is refreshed. */
    buy: (storeProductId: string) => {
      state.storePurchases.push({ storeTransactionId: `s-${storeProductId}`, userId: ANA_ID, storeProductId, purchasedAt: '2026-12-07T05:00:00Z', creditedTransactionId: null });
      return Number(call('ana', 'POST', '/purchases/refresh').balance_units);
    },
    charge: (token: 'ana' | 'ben', key: string, items: number) => Number(call(token, 'POST', '/exams/charge', { idempotency_key: key, exam_name: 'Drill', item_count: items }).balance_units),
    /** Ben's balance as /me reports it after a gift. */
    benBalance: () => Number(call('ben', 'GET', '/me').balance_units),
  };
}

async function setAlert(thresholdPoints: number, isAlerted = false) {
  await saveLowPointsAlertSettings(database, { lowPointsAlertOn: true, lowPointsThresholdUnits: thresholdPoints * 4 });
  await saveLowPointsAlerted(database, isAlerted);
}

const check = async (balanceUnits: number) => (await import('../actions')).checkLowPoints(balanceUnits);

beforeEach(async () => {
  database = await openMigratedMemoryDatabase();
  rung.length = 0;
  canNotify = true;
});

describe('AC29: the low points alert after a send', () => {
  it('rings once when a send takes the balance below the threshold, not again on the next send', async () => {
    const api = server();
    await setAlert(100); // 400 units; Ana holds 568

    const afterFirst = api.send('k1', 50);
    expect(afterFirst).toBe(368);
    await check(afterFirst);
    expect(rung).toEqual([368]);
    expect((await getSettings(database)).lowPointsAlerted).toBe(true);

    await check(api.send('k2', 10));
    expect(rung).toEqual([368]);
  });

  it('does not ring for a send that stays at or above the threshold', async () => {
    const api = server();
    await setAlert(92); // 368 units: V9 lands exactly on it

    await check(api.send('k1', 50));
    expect(rung).toEqual([]);
    expect((await getSettings(database)).lowPointsAlerted).toBe(false);
  });

  it('re-arms after a purchase lifts the balance back, then rings again on the next send below', async () => {
    const api = server();
    await setAlert(100);
    await check(api.send('k1', 50));

    const afterBuy = api.buy('reviewer_points_120');
    expect(afterBuy).toBe(368 + 480);
    await check(afterBuy);
    expect((await getSettings(database)).lowPointsAlerted).toBe(false);

    await check(api.send('k2', 120)); // 848 − 480 = 368
    expect(rung).toEqual([368, 368]);
  });

  it('re-arms when a finished ad lifts the balance to the threshold', async () => {
    const api = server();
    await setAlert(83); // 332 units
    await check(api.send('k1', 60)); // 568 − 240 = 328
    expect(rung).toEqual([328]);

    expect(api.watchAd()).toBe(330); // one ad is +0.5 points (2 units): still below 332
    const afterAd = api.watchAd();
    expect(afterAd).toBe(332);
    await check(afterAd);
    expect((await getSettings(database)).lowPointsAlerted).toBe(false);
  });

  it('re-arms the recipient when a received gift lifts their balance, then rings on their next exam below', async () => {
    const api = server();
    await setAlert(30, true); // 120 units; Ben at 0, already alerted

    api.send('k1', 50);
    const benAfterGift = api.benBalance();
    expect(benAfterGift).toBe(200);
    await check(benAfterGift);
    expect((await getSettings(database)).lowPointsAlerted).toBe(false);

    await check(api.charge('ben', 'c1', 100)); // 200 − 100 = 100, below 120
    expect(rung).toEqual([100]);
  });

  it('stays unrung (and keeps trying) when the phone will not show notifications', async () => {
    const api = server();
    await setAlert(100);
    canNotify = false;
    await check(api.send('k1', 50));
    expect((await getSettings(database)).lowPointsAlerted).toBe(false);

    canNotify = true;
    await check(api.send('k2', 1));
    expect(rung).toEqual([364]);
  });

  it('never rings when the alert is switched off', async () => {
    const api = server();
    await saveLowPointsAlertSettings(database, { lowPointsAlertOn: false, lowPointsThresholdUnits: 400 });
    await check(api.send('k1', 140));
    expect(rung).toEqual([]);
  });
});
