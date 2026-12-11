import { describe, expect, it } from 'vitest';
import { handleMockRequest, type MockContext } from '../mock/mockServer';
import { ANA_ID, BEN_ID, createSeedState, MOCK_SEND_SETTINGS, type MockSendSettings } from '../mock/mockState';

/** Ana has 568 units (142 points), all of it bought, so all of it sendable. Ben starts with nothing. */
function setup(now = '2026-12-07T05:00:00Z', sendSettings: MockSendSettings = MOCK_SEND_SETTINGS) {
  const state = createSeedState();
  state.tokens.ana = ANA_ID;
  state.tokens.ben = BEN_ID;
  let clockNow = new Date(now);
  let idCounter = 0;
  const context: MockContext = { state, createId: () => `id-${++idCounter}`, now: () => clockNow, sendSettings };
  const call = (token: 'ana' | 'ben', method: string, path: string, body: Record<string, unknown> | null = null, query = '') =>
    handleMockRequest(context, { method, path, query: new URLSearchParams(query), body, token });
  const send = (key: string, email: string, points: number, token: 'ana' | 'ben' = 'ana') => call(token, 'POST', '/points/transfers', { idempotency_key: key, email, points });
  const preview = (email: string, points: number, token: 'ana' | 'ben' = 'ana') => call(token, 'POST', '/points/transfers/preview', { email, points });
  return {
    state,
    context,
    call,
    send,
    preview,
    setNow: (iso: string) => (clockNow = new Date(iso)),
    ana: () => state.users.find((user) => user.id === ANA_ID)!,
    ben: () => state.users.find((user) => user.id === BEN_ID)!,
  };
}

type Body = { success: boolean; code?: string; result?: Record<string, unknown>; results?: Array<Record<string, unknown>> };
const body = (answer: { body: unknown }) => answer.body as Body;

describe('POST /points/transfers/preview', () => {
  it('names the recipient and what the sender would have left, and writes nothing', () => {
    const env = setup();
    const answer = env.preview(' Ben@Example.com ', 50);
    expect(answer.status).toBe(200);
    expect(body(answer).result).toEqual({
      recipient: { display_name: 'Ben C.', email: 'ben@example.com' },
      points: 50,
      units: 200,
      balance_after_units: 368,
      sendable_after_units: 368,
    });
    expect(env.ana().balanceUnits).toBe(568);
    expect(env.state.transfers).toEqual([]);
  });

  it('AC17: an unknown email is 404 recipient_not_found', () => {
    const answer = setup().preview('nobody@example.com', 5);
    expect(answer.status).toBe(404);
    expect(body(answer).code).toBe('recipient_not_found');
  });

  it('AC18: your own email in any case, with spaces, is 422 cannot_send_to_self', () => {
    const answer = setup().preview('  ANA@example.com ', 5);
    expect(answer.status).toBe(422);
    expect(body(answer).code).toBe('cannot_send_to_self');
  });

  it('AC19: more than the sendable amount is 402 insufficient_sendable_points', () => {
    const answer = setup().preview('ben@example.com', 143);
    expect(answer.status).toBe(402);
    expect(body(answer).code).toBe('insufficient_sendable_points');
  });

  it('refuses a bad email or a points count that is not a whole number from 1 to 1,000 with validation_failed', () => {
    const env = setup();
    for (const points of [0, -3, 2.5, 1_001, '10', null]) {
      const answer = env.call('ana', 'POST', '/points/transfers/preview', { email: 'ben@example.com', points });
      expect(answer.status, String(points)).toBe(422);
      expect(body(answer).code).toBe('validation_failed');
    }
    expect(env.preview('not-an-email', 5).status).toBe(422);
    expect(env.preview(`${'a'.repeat(250)}@example.com`, 5).status).toBe(422);
  });

  it('shows the masked email when the account has no name', () => {
    const env = setup();
    env.ben().firstName = '';
    env.ben().lastName = '';
    expect(body(env.preview('ben@example.com', 5)).result?.recipient).toEqual({ display_name: 'b•••n@example.com', email: 'ben@example.com' });
  });

  it('answers sending_disabled when sending is switched off', () => {
    const answer = setup('2026-12-07T05:00:00Z', { ...MOCK_SEND_SETTINGS, enabled: false }).preview('ben@example.com', 5);
    expect(answer.status).toBe(403);
    expect(body(answer).code).toBe('sending_disabled');
  });

  it('checks in the server order: switched off, self, unknown recipient, sendable, daily limit', () => {
    const off = setup('2026-12-07T05:00:00Z', { ...MOCK_SEND_SETTINGS, enabled: false });
    // Switched off wins over an unknown recipient and over sending to yourself: a disabled feature reveals nothing.
    expect(body(off.preview('nobody@example.com', 5)).code).toBe('sending_disabled');
    expect(body(off.preview('ana@example.com', 5)).code).toBe('sending_disabled');

    const on = setup('2026-12-07T05:00:00Z');
    expect(body(on.preview('ana@example.com', 5)).code).toBe('cannot_send_to_self');
    expect(body(on.preview('nobody@example.com', 5)).code).toBe('recipient_not_found');
    // Too many points for the sendable amount is refused before the daily limit is looked at.
    expect(body(on.preview('ben@example.com', 1_000)).code).toBe('insufficient_sendable_points');
  });
});

describe('POST /points/transfers', () => {
  it('AC21: sends once; both ledgers get a row and the balances move', () => {
    const env = setup();
    const answer = env.send('key-1', 'ben@example.com', 50);
    expect(answer.status).toBe(201);
    expect(body(answer).result).toMatchObject({
      transfer_id: 'id-1',
      recipient: { display_name: 'Ben C.', email: 'ben@example.com' },
      points: 50,
      units: 200,
      balance_units: 368,
      sendable_units: 368,
      is_replay: false,
    });
    expect(env.ana().balanceUnits).toBe(368);
    expect(env.ben().balanceUnits).toBe(200);

    const anaRows = env.state.transactions.filter((row) => row.userId === ANA_ID && row.type === 'transfer_out');
    const benRows = env.state.transactions.filter((row) => row.userId === BEN_ID);
    expect(anaRows).toHaveLength(1);
    expect(anaRows[0]).toMatchObject({ units: -200, balanceAfterUnits: 368, counterpartyId: BEN_ID });
    expect(benRows).toHaveLength(1);
    expect(benRows[0]).toMatchObject({ type: 'transfer_in', units: 200, balanceAfterUnits: 200, sendableAfterUnits: 0, counterpartyId: ANA_ID });
  });

  it('AC25: Ben gets the points but they are not sendable, so his own send is refused', () => {
    const env = setup();
    env.send('key-1', 'ben@example.com', 50);
    expect(env.ben().sendableUnits).toBe(0);
    const me = body(env.call('ben', 'GET', '/me')).result;
    expect(me).toMatchObject({ balance_units: 200, sendable_units: 0 });
    const answer = env.send('ben-key', 'ana@example.com', 1, 'ben');
    expect(answer.status).toBe(402);
    expect(body(answer).code).toBe('insufficient_sendable_points');
  });

  it('AC22: a retry with the same key and details is a replay, answered with the first result, and sends nothing more', () => {
    const env = setup();
    env.send('key-1', 'ben@example.com', 50);
    const replay = env.send('key-1', ' BEN@example.com', 50);
    expect(replay.status).toBe(200);
    expect(body(replay).result).toMatchObject({ transfer_id: 'id-1', is_replay: true, balance_units: 368, sendable_units: 368 });
    expect(env.state.transfers).toHaveLength(1);
    expect(env.ana().balanceUnits).toBe(368);
    expect(env.state.transactions.filter((row) => row.type === 'transfer_out')).toHaveLength(1);
  });

  it('a replay still answers with the first balance after later activity', () => {
    const env = setup();
    env.send('key-1', 'ben@example.com', 50);
    env.send('key-2', 'ben@example.com', 10);
    expect(body(env.send('key-1', 'ben@example.com', 50)).result).toMatchObject({ is_replay: true, balance_units: 368 });
  });

  it('the same key with another email or amount is 409 idempotency_key_reused', () => {
    const env = setup();
    env.send('key-1', 'ben@example.com', 50);
    for (const retry of [env.send('key-1', 'ben@example.com', 51), env.send('key-1', 'ana@example.com', 50)]) {
      expect(retry.status).toBe(409);
      expect(body(retry).code).toBe('idempotency_key_reused');
    }
    expect(env.state.transfers).toHaveLength(1);
  });

  it('needs an idempotency key', () => {
    const env = setup();
    const answer = env.call('ana', 'POST', '/points/transfers', { email: 'ben@example.com', points: 5 });
    expect(answer.status).toBe(422);
    expect(env.state.transfers).toEqual([]);
  });

  it('re-checks inside the send: self, unknown, over the sendable amount, switched off', () => {
    const env = setup();
    expect(body(env.send('a', 'ana@example.com', 5)).code).toBe('cannot_send_to_self');
    expect(body(env.send('b', 'nobody@example.com', 5)).code).toBe('recipient_not_found');
    expect(body(env.send('c', 'ben@example.com', 143)).code).toBe('insufficient_sendable_points');
    const off = setup('2026-12-07T05:00:00Z', { ...MOCK_SEND_SETTINGS, enabled: false });
    expect(body(off.send('d', 'ben@example.com', 5)).code).toBe('sending_disabled');
    expect(env.state.transfers).toEqual([]);
    expect(env.ana().balanceUnits).toBe(568);
  });

  it('spends the non-sendable points first on an exam, so a received gift is used before bought points', () => {
    const env = setup();
    env.send('key-1', 'ben@example.com', 20);
    // Ben has 80 units, none sendable; give him bought points so there is both kinds.
    env.ben().balanceUnits += 100;
    env.ben().sendableUnits += 100;
    const charge = env.call('ben', 'POST', '/exams/charge', { idempotency_key: 'exam-1', exam_name: 'Drill', item_count: 60 });
    expect(charge.status).toBe(201);
    expect(env.ben()).toMatchObject({ balanceUnits: 120, sendableUnits: 100 });
    const second = env.call('ben', 'POST', '/exams/charge', { idempotency_key: 'exam-2', exam_name: 'Drill', item_count: 30 });
    expect(second.status).toBe(201);
    expect(env.ben()).toMatchObject({ balanceUnits: 90, sendableUnits: 90 });
  });
});

describe('the daily sending limit (Manila day)', () => {
  it('AC23: the 6th send in a day is 429 send_limit_reached', () => {
    const env = setup();
    for (let i = 1; i <= 5; i++) expect(env.send(`key-${i}`, 'ben@example.com', 1).status).toBe(201);
    const sixth = env.send('key-6', 'ben@example.com', 1);
    expect(sixth.status).toBe(429);
    expect(body(sixth).code).toBe('send_limit_reached');
    expect(env.preview('ben@example.com', 1).status).toBe(429);
    // A replay of an earlier send is still answered.
    expect(env.send('key-1', 'ben@example.com', 1).status).toBe(200);
  });

  it('a send that takes the day over 1,000 points is refused, and 1,000 exactly is allowed', () => {
    const env = setup();
    env.ana().balanceUnits = env.ana().sendableUnits = 4_000 * 4;
    expect(env.send('a', 'ben@example.com', 600).status).toBe(201);
    const over = env.send('b', 'ben@example.com', 401);
    expect(over.status).toBe(429);
    expect(body(over).code).toBe('send_limit_reached');
    expect(env.send('c', 'ben@example.com', 400).status).toBe(201);
  });

  it('the limit resets at midnight Manila: 15:59:59Z still counts, 16:00:00Z starts a new day', () => {
    const env = setup('2026-12-07T10:00:00Z');
    for (let i = 1; i <= 5; i++) env.send(`key-${i}`, 'ben@example.com', 1);
    env.setNow('2026-12-07T15:59:59Z');
    expect(env.send('late', 'ben@example.com', 1).status).toBe(429);
    env.setNow('2026-12-07T16:00:00Z');
    expect(env.send('next-day', 'ben@example.com', 1).status).toBe(201);
  });

  it('one account sending does not use up another account\'s day', () => {
    const env = setup();
    for (let i = 1; i <= 5; i++) env.send(`key-${i}`, 'ben@example.com', 1);
    env.ben().balanceUnits = env.ben().sendableUnits = 40;
    expect(env.send('ben-1', 'ana@example.com', 1, 'ben').status).toBe(201);
  });
});

describe('history for transfers', () => {
  it('lists "Sent to" for the sender and "Received from" for the recipient, with counterparty names', () => {
    const env = setup();
    env.send('key-1', 'ben@example.com', 50);
    const anaTop = body(env.call('ana', 'GET', '/points/transactions', null, 'per_page=1')).results?.[0];
    expect(anaTop).toMatchObject({ type: 'transfer_out', units: -200, counterparty_name: 'Ben C.', sendable_after_units: 368 });
    const benTop = body(env.call('ben', 'GET', '/points/transactions')).results?.[0];
    expect(benTop).toMatchObject({ type: 'transfer_in', units: 200, counterparty_name: 'Ana R.', sendable_after_units: 0 });
  });

  it('AC28: search matches the counterparty name as well as the exam name', () => {
    const env = setup();
    env.send('key-1', 'ben@example.com', 50);
    const byName = body(env.call('ana', 'GET', '/points/transactions', null, 'search=ben')).results ?? [];
    expect(byName).toHaveLength(1);
    expect(byName[0].type).toBe('transfer_out');
    expect((body(env.call('ana', 'GET', '/points/transactions', null, 'search=pharmacology')).results ?? []).every((row) => row.type === 'exam_charge')).toBe(true);
  });

  it('names a deleted counterparty "a deleted account"', () => {
    const env = setup();
    env.send('key-1', 'ben@example.com', 50);
    expect(env.call('ben', 'DELETE', '/me').status).toBe(200);
    const top = body(env.call('ana', 'GET', '/points/transactions', null, 'per_page=1')).results?.[0];
    expect(top?.counterparty_name).toBe('a deleted account');
  });

  it('keeps the other rows\' counterparty name null', () => {
    const env = setup();
    expect(body(env.call('ana', 'GET', '/points/transactions', null, 'per_page=1')).results?.[0].counterparty_name).toBeNull();
  });
});
