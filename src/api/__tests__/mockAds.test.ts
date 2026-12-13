import { describe, expect, it } from 'vitest';
import { computeAdWindow, creditMockAdReward } from '../mock/mockAds';
import { applyLedgerRule } from '../mock/mockLedger';
import { handleMockRequest, type MockContext } from '../mock/mockServer';
import { ANA_ID, createSeedState, MOCK_AD_SETTINGS, type MockAdSettings } from '../mock/mockState';

const TOKEN_SHAPE = /^[A-Za-z0-9_-]{43}$/;

function setup(now = '2026-12-07T05:00:00Z', adSettings: MockAdSettings = MOCK_AD_SETTINGS) {
  const state = createSeedState();
  state.tokens['t'] = ANA_ID;
  let clockNow = new Date(now);
  const context: MockContext = { state, createId: () => 'id', now: () => clockNow, adSettings };
  const call = (method: string, path: string, body: Record<string, unknown> | null = null, query: Record<string, string> = {}) =>
    handleMockRequest(context, { method, path, query: new URLSearchParams(query), body, token: 't' });
  return { state, context, call, setNow: (iso: string) => (clockNow = new Date(iso)), ana: () => state.users.find((user) => user.id === ANA_ID)! };
}

type Result = { result: Record<string, unknown> };
const result = (answer: { body: unknown }) => (answer.body as Result).result;

/** Asks for a token and plays the ad network's callback for it. */
function watchOneAd(env: ReturnType<typeof setup>) {
  const answer = env.call('POST', '/points/ads/tokens', { platform: 'android' });
  if (answer.status !== 201) return answer;
  creditMockAdReward(env.context, String(result(answer).token));
  return answer;
}

describe('the ad window in Manila', () => {
  it('V20: 03:59:59Z is still the window that began at 16:00Z the day before', () => {
    const window = computeAdWindow(new Date('2026-12-07T03:59:59Z'), 12);
    expect(window.start.toISOString()).toBe('2026-12-06T16:00:00.000Z');
    expect(window.nextResetAt.toISOString()).toBe('2026-12-07T04:00:00.000Z');
  });

  it('V21: 04:00:00Z starts the next window, which resets at 16:00Z', () => {
    const window = computeAdWindow(new Date('2026-12-07T04:00:00Z'), 12);
    expect(window.start.toISOString()).toBe('2026-12-07T04:00:00.000Z');
    expect(window.nextResetAt.toISOString()).toBe('2026-12-07T16:00:00.000Z');
  });
});

describe('the ledger rule (finance rules, buckets)', () => {
  it('walks the worked example: buy 150, three ads, an exam, ends with the ad units spent first', () => {
    let bucket = { balanceUnits: 0, sendableUnits: 0 };
    bucket = applyLedgerRule(bucket, 'purchase', 600);
    expect(bucket).toEqual({ balanceUnits: 600, sendableUnits: 600 });
    for (let i = 0; i < 3; i++) bucket = applyLedgerRule(bucket, 'ad_reward', 2);
    expect(bucket).toEqual({ balanceUnits: 606, sendableUnits: 600 });
    bucket = applyLedgerRule(bucket, 'exam_charge', -30);
    expect(bucket).toEqual({ balanceUnits: 576, sendableUnits: 576 });
  });

  it('V10: an adjustment down spends the ad units first; a received gift never becomes sendable', () => {
    expect(applyLedgerRule({ balanceUnits: 612, sendableUnits: 600 }, 'adjustment', -20)).toEqual({ balanceUnits: 592, sendableUnits: 592 });
    expect(applyLedgerRule({ balanceUnits: 0, sendableUnits: 0 }, 'transfer_in', 200)).toEqual({ balanceUnits: 200, sendableUnits: 0 });
  });
});

const STATUS = (env: ReturnType<typeof setup>) => env.call('GET', '/points/ads/status', null, { platform: 'android' });
const TOKEN = (env: ReturnType<typeof setup>) => env.call('POST', '/points/ads/tokens', { platform: 'android' });

describe('GET /points/ads/status', () => {
  it('reads the rolling window, the bonus and both balances; nothing is waiting before the first ad', () => {
    const env = setup('2026-12-07T05:00:00Z');
    const answer = STATUS(env);
    expect(answer.status).toBe(200);
    expect(result(answer)).toEqual({
      enabled: true,
      reason: null,
      units_per_ad: 2,
      ads_per_window: 10,
      window_hours: 12,
      ads_left: 10,
      next_slot_at: null,
      can_watch: true,
      balance_units: 568,
      sendable_units: 568,
      bonus: { ads_required: 100, bonus_units: 20, period_hours: 120, ads_counted: 0 },
    });
  });

  it('needs a platform, android or ios', () => {
    const env = setup();
    expect(env.call('GET', '/points/ads/status').status).toBe(422);
    expect(env.call('GET', '/points/ads/status', null, { platform: 'web' }).status).toBe(422);
  });

  it('reports ads_disabled when the server has them off', () => {
    const env = setup('2026-12-07T05:00:00Z', { ...MOCK_AD_SETTINGS, enabled: false });
    expect(result(STATUS(env))).toMatchObject({ enabled: false, reason: 'ads_disabled', can_watch: false });
  });

  it('leaves the bonus out (null) when it is switched off', () => {
    const env = setup('2026-12-07T05:00:00Z', { ...MOCK_AD_SETTINGS, bonus: { ...MOCK_AD_SETTINGS.bonus, enabled: false } });
    expect(result(STATUS(env)).bonus).toBeNull();
  });
});

describe('POST /points/ads/tokens', () => {
  it('issues a 43-character token for an hour', () => {
    const env = setup('2026-12-07T05:00:00Z');
    const answer = TOKEN(env);
    expect(answer.status).toBe(201);
    expect(String(result(answer).token)).toMatch(TOKEN_SHAPE);
    expect(result(answer)).toMatchObject({ expires_at: '2026-12-07T06:00:00.000Z', ads_left: 10, next_slot_at: null });
  });

  it('refuses without a platform', () => {
    expect(setup().call('POST', '/points/ads/tokens').status).toBe(422);
  });

  it('refuses with 403 ads_disabled when ads are off, and issues nothing', () => {
    const env = setup('2026-12-07T05:00:00Z', { ...MOCK_AD_SETTINGS, enabled: false });
    expect(TOKEN(env)).toMatchObject({ status: 403, body: { code: 'ads_disabled' } });
    expect(env.state.adTokens).toHaveLength(0);
  });

  it('needs a signed-in account', () => {
    const env = setup();
    const answer = handleMockRequest(env.context, { method: 'POST', path: '/points/ads/tokens', query: new URLSearchParams(), body: { platform: 'android' }, token: null });
    expect(answer.status).toBe(401);
  });
});

describe('the credit (the ad network callback)', () => {
  it('ten ads fill the window; the next token is refused with 429 window_cap and the slot time', () => {
    const env = setup('2026-12-07T05:00:00Z');
    const before = env.ana().balanceUnits;
    for (let i = 0; i < 9; i++) watchOneAd(env);
    expect(result(STATUS(env))).toMatchObject({ ads_left: 1, can_watch: true });
    watchOneAd(env);
    expect(result(STATUS(env))).toMatchObject({ ads_left: 0, can_watch: false, reason: 'window_cap', next_slot_at: '2026-12-07T17:00:00.000Z' });
    expect(env.ana().balanceUnits).toBe(before + 10 * 2);
    expect(TOKEN(env)).toMatchObject({ status: 429, body: { code: 'window_cap' } });
  });

  it('is rolling: each ad frees its own slot 12 hours after it was watched, not at a fixed hour', () => {
    const env = setup('2026-12-07T05:00:00Z');
    watchOneAd(env);
    env.setNow('2026-12-07T05:30:00Z');
    for (let i = 0; i < 9; i++) watchOneAd(env);
    expect(TOKEN(env).status).toBe(429);
    env.setNow('2026-12-07T16:59:59Z');
    expect(TOKEN(env).status).toBe(429);
    // The first ad (05:00) frees its slot at 17:00; the nine from 05:30 are still counted.
    env.setNow('2026-12-07T17:00:00Z');
    expect(result(STATUS(env))).toMatchObject({ ads_left: 1, next_slot_at: '2026-12-07T17:30:00.000Z' });
    expect(TOKEN(env).status).toBe(201);
  });

  it('adds one ad_reward row, adds to the balance and not to what can be sent', () => {
    const env = setup();
    const sendable = env.ana().sendableUnits;
    watchOneAd(env);
    const row = env.state.transactions[env.state.transactions.length - 1];
    expect(row).toMatchObject({ type: 'ad_reward', units: 2, balanceAfterUnits: 570, sendableAfterUnits: sendable });
    expect(env.ana()).toMatchObject({ balanceUnits: 570, sendableUnits: sendable });
  });

  it('counts the bonus as the ads are watched, to the server\'s total', () => {
    const env = setup('2026-12-07T05:00:00Z');
    watchOneAd(env);
    expect(result(STATUS(env)).bonus).toMatchObject({ ads_counted: 1 });
  });

  it('pays the bonus once with the 100th ad within 5 days, counts each ad toward one bonus only, and it is not sendable', () => {
    const env = setup('2026-12-01T00:00:00Z');
    const sendable = env.ana().sendableUnits;
    const before = env.ana().balanceUnits;
    // Ten ads a day for ten days, 12 hours apart so the cap never blocks.
    for (let day = 0; day < 9; day++) {
      env.setNow(new Date(Date.parse('2026-12-01T00:00:00Z') + day * 12 * 3_600_000).toISOString());
      for (let i = 0; i < 10; i++) watchOneAd(env);
    }
    // 90 ads in 4.5 days: no bonus yet.
    expect(env.state.transactions.filter((row) => row.type === 'ad_bonus')).toHaveLength(0);
    env.setNow(new Date(Date.parse('2026-12-01T00:00:00Z') + 9 * 12 * 3_600_000).toISOString());
    for (let i = 0; i < 10; i++) watchOneAd(env);
    const bonuses = env.state.transactions.filter((row) => row.type === 'ad_bonus');
    expect(bonuses).toHaveLength(1);
    expect(bonuses[0]).toMatchObject({ units: 20 });
    expect(env.ana().balanceUnits).toBe(before + 100 * 2 + 20);
    expect(env.ana().sendableUnits).toBe(sendable);
    // Counting starts over after the bonus: those 100 ads are spent.
    expect(result(STATUS(env)).bonus).toMatchObject({ ads_counted: 0 });
  });

  it('credits a token once, however many times the callback arrives', () => {
    const env = setup();
    const token = String(result(TOKEN(env)).token);
    expect(creditMockAdReward(env.context, token)).not.toBeNull();
    expect(creditMockAdReward(env.context, token)).toBeNull();
    expect(env.ana().balanceUnits).toBe(570);
  });

  it('refuses a token it never issued, and an expired one', () => {
    const env = setup('2026-12-07T05:00:00Z');
    expect(creditMockAdReward(env.context, 'x'.repeat(43))).toBeNull();
    const token = String(result(TOKEN(env)).token);
    env.setNow('2026-12-07T06:00:01Z');
    expect(creditMockAdReward(env.context, token)).toBeNull();
    expect(env.ana().balanceUnits).toBe(568);
  });

  it('an ad credited after the window filled up is refused (the token was issued earlier)', () => {
    const env = setup();
    const slow = String(result(TOKEN(env)).token);
    for (let i = 0; i < 10; i++) watchOneAd(env);
    expect(creditMockAdReward(env.context, slow)).toBeNull();
  });

  it('an exam charge afterwards spends the ad units first, so sendable stays whole', () => {
    const env = setup();
    for (let i = 0; i < 3; i++) watchOneAd(env);
    const answer = env.call('POST', '/exams/charge', { idempotency_key: 'k1', exam_name: 'Drill', item_count: 30 });
    expect(result(answer)).toMatchObject({ balance_units: 574 - 30, sendable_units: 544 });
  });

  it('a purchase adds to what can be sent, an ad does not', () => {
    const env = setup();
    env.state.storePurchases.push({ storeTransactionId: 's1', userId: ANA_ID, storeProductId: 'reviewer_points_50', purchasedAt: '2026-12-07T05:00:00Z', creditedTransactionId: null });
    const answer = env.call('POST', '/purchases/refresh');
    expect(result(answer)).toMatchObject({ credited_units: 200, balance_units: 768, sendable_units: 768 });
  });
});
