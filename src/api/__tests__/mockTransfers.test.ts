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
  const send = (key: string, recipientPublicId: string, points: number, token: 'ana' | 'ben' = 'ana') => call(token, 'POST', '/points/transfers', { idempotency_key: key, recipient_public_id: recipientPublicId, points });
  const preview = (recipientPublicId: string, points: number, token: 'ana' | 'ben' = 'ana') => call(token, 'POST', '/points/transfers/preview', { recipient_public_id: recipientPublicId, points });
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
    const answer = env.preview(' BenC4k9 \n', 50);
    expect(answer.status).toBe(200);
    expect(body(answer).result).toEqual({
      recipient: { display_name: 'Ben C.', public_id: 'BenC4k9' },
      points: 50,
      units: 200,
      balance_after_units: 368,
      sendable_after_units: 368,
    });
    expect(env.ana().balanceUnits).toBe(568);
    expect(env.state.transfers).toEqual([]);
  });

  it('AC11: an unknown User ID is 404 recipient_not_found', () => {
    const answer = setup().preview('zzzzzzz', 5);
    expect(answer.status).toBe(404);
    expect(body(answer).code).toBe('recipient_not_found');
  });

  it('AC12: your own User ID is 422 cannot_send_to_self', () => {
    const answer = setup().preview('  AnaR7x2 ', 5);
    expect(answer.status).toBe(422);
    expect(body(answer).code).toBe('cannot_send_to_self');
  });

  it('AC19: more than the sendable amount is 402 insufficient_sendable_points', () => {
    const answer = setup().preview('BenC4k9', 143);
    expect(answer.status).toBe(402);
    expect(body(answer).code).toBe('insufficient_sendable_points');
  });

  it('refuses a bad User ID or a points count that is not a whole number from 1 to 1,000 with validation_failed', () => {
    const env = setup();
    for (const points of [0, -3, 2.5, 1_001, '10', null]) {
      env.setNow(new Date(env.context.now().getTime() + 61_000).toISOString());
      const answer = env.call('ana', 'POST', '/points/transfers/preview', { recipient_public_id: 'BenC4k9', points });
      expect(answer.status, String(points)).toBe(422);
      expect(body(answer).code).toBe('validation_failed');
    }
    for (const bad of ['', 'BenC4k', 'BenC4k98', 'BenC-k9', 'ñenC4k9', 'Ben C4k']) {
      // The limiter counts every request, so keep each minute under its 10.
      env.setNow(new Date(env.context.now().getTime() + 61_000).toISOString());
      const answer = env.preview(bad, 5);
      expect(answer.status, bad).toBe(422);
      expect(body(answer).code).toBe('validation_failed');
    }
    // An email-only body (the old contract) is a validation error on recipient_public_id.
    const emailOnly = env.call('ana', 'POST', '/points/transfers/preview', { email: 'ben@example.com', points: 5 });
    expect(emailOnly.status).toBe(422);
    expect((emailOnly.body as { errors: Record<string, string[]> }).errors.recipient_public_id).toBeDefined();
  });

  it('AC3: capital and small letters are different IDs', () => {
    const env = setup();
    expect(body(env.preview('BENC4K9', 5)).code).toBe('recipient_not_found');
    expect(body(env.preview('benc4k9', 5)).code).toBe('recipient_not_found');
    expect(body(env.preview('anar7x2', 5)).code).toBe('recipient_not_found');
  });

  it('AC18: shows "User {id}" when the account has no name, and never an email', () => {
    const env = setup();
    env.ben().firstName = '';
    env.ben().lastName = '';
    const answer = env.preview('BenC4k9', 5);
    expect(body(answer).result?.recipient).toEqual({ display_name: 'User BenC4k9', public_id: 'BenC4k9' });
    expect(JSON.stringify(answer.body)).not.toContain('@');
  });

  it('answers sending_disabled when sending is switched off', () => {
    const answer = setup('2026-12-07T05:00:00Z', { ...MOCK_SEND_SETTINGS, enabled: false }).preview('BenC4k9', 5);
    expect(answer.status).toBe(403);
    expect(body(answer).code).toBe('sending_disabled');
  });

  it('checks in the server order (D8): switched off, self, sendable, daily limit, and the unknown recipient LAST', () => {
    const off = setup('2026-12-07T05:00:00Z', { ...MOCK_SEND_SETTINGS, enabled: false });
    // Switched off wins over an unknown recipient and over sending to yourself: a disabled feature reveals nothing.
    expect(body(off.preview('zzzzzzz', 5)).code).toBe('sending_disabled');
    expect(body(off.preview('AnaR7x2', 5)).code).toBe('sending_disabled');

    const on = setup('2026-12-07T05:00:00Z');
    expect(body(on.preview('AnaR7x2', 5)).code).toBe('cannot_send_to_self');
    expect(body(on.preview('zzzzzzz', 5)).code).toBe('recipient_not_found');
    // Too many points for the sendable amount is refused before the lookup, even for an ID that does not exist.
    expect(body(on.preview('BenC4k9', 1_000)).code).toBe('insufficient_sendable_points');
    expect(body(on.preview('zzzzzzz', 1_000)).code).toBe('insufficient_sendable_points');
  });

  it('AC13: a sender with nothing sendable gets 402, not 404, for an ID that does not exist', () => {
    const answer = setup().preview('zzzzzzz', 5, 'ben');
    expect(answer.status).toBe(402);
    expect(body(answer).code).toBe('insufficient_sendable_points');
  });

  it('AC13: a sender at the daily sending limit gets 429 send_limit_reached, not 404, for an ID that does not exist', () => {
    const env = setup();
    for (let i = 1; i <= 5; i++) env.send(`key-${i}`, 'BenC4k9', 1);
    const answer = env.preview('zzzzzzz', 1);
    expect(answer.status).toBe(429);
    expect(body(answer).code).toBe('send_limit_reached');
  });
});

describe('POST /points/transfers', () => {
  it('AC21: sends once; both ledgers get a row and the balances move', () => {
    const env = setup();
    const answer = env.send('key-1', 'BenC4k9', 50);
    expect(answer.status).toBe(201);
    expect(body(answer).result).toMatchObject({
      transfer_id: 'id-1',
      recipient: { display_name: 'Ben C.', public_id: 'BenC4k9' },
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
    env.send('key-1', 'BenC4k9', 50);
    expect(env.ben().sendableUnits).toBe(0);
    const me = body(env.call('ben', 'GET', '/me')).result;
    expect(me).toMatchObject({ balance_units: 200, sendable_units: 0 });
    const answer = env.send('ben-key', 'AnaR7x2', 1, 'ben');
    expect(answer.status).toBe(402);
    expect(body(answer).code).toBe('insufficient_sendable_points');
  });

  it('AC22: a retry with the same key and details is a replay, answered with the first result, and sends nothing more', () => {
    const env = setup();
    env.send('key-1', 'BenC4k9', 50);
    const replay = env.send('key-1', ' BenC4k9', 50);
    expect(replay.status).toBe(200);
    expect(body(replay).result).toMatchObject({ transfer_id: 'id-1', is_replay: true, balance_units: 368, sendable_units: 368 });
    expect(env.state.transfers).toHaveLength(1);
    expect(env.ana().balanceUnits).toBe(368);
    expect(env.state.transactions.filter((row) => row.type === 'transfer_out')).toHaveLength(1);
  });

  it('a replay still answers with the first balance after later activity', () => {
    const env = setup();
    env.send('key-1', 'BenC4k9', 50);
    env.send('key-2', 'BenC4k9', 10);
    expect(body(env.send('key-1', 'BenC4k9', 50)).result).toMatchObject({ is_replay: true, balance_units: 368 });
  });

  it('the same key with another User ID or amount is 409 idempotency_key_reused', () => {
    const env = setup();
    env.send('key-1', 'BenC4k9', 50);
    for (const retry of [env.send('key-1', 'BenC4k9', 51), env.send('key-1', 'AnaR7x2', 50)]) {
      expect(retry.status).toBe(409);
      expect(body(retry).code).toBe('idempotency_key_reused');
    }
    expect(env.state.transfers).toHaveLength(1);
  });

  it('needs an idempotency key', () => {
    const env = setup();
    const answer = env.call('ana', 'POST', '/points/transfers', { recipient_public_id: 'BenC4k9', points: 5 });
    expect(answer.status).toBe(422);
    expect(env.state.transfers).toEqual([]);
  });

  it('re-checks inside the send: self, over the sendable amount, switched off', () => {
    const env = setup();
    expect(body(env.send('a', 'AnaR7x2', 5)).code).toBe('cannot_send_to_self');
    expect(body(env.send('b', 'zzzzzzz', 5)).code).toBe('recipient_not_found');
    expect(body(env.send('c', 'BenC4k9', 143)).code).toBe('insufficient_sendable_points');
    const off = setup('2026-12-07T05:00:00Z', { ...MOCK_SEND_SETTINGS, enabled: false });
    expect(body(off.send('d', 'BenC4k9', 5)).code).toBe('sending_disabled');
    expect(env.state.transfers).toEqual([]);
    expect(env.ana().balanceUnits).toBe(568);
  });

  it('spends the non-sendable points first on an exam, so a received gift is used before bought points', () => {
    const env = setup();
    env.send('key-1', 'BenC4k9', 20);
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
    for (let i = 1; i <= 5; i++) expect(env.send(`key-${i}`, 'BenC4k9', 1).status).toBe(201);
    const sixth = env.send('key-6', 'BenC4k9', 1);
    expect(sixth.status).toBe(429);
    expect(body(sixth).code).toBe('send_limit_reached');
    expect(env.preview('BenC4k9', 1).status).toBe(429);
    // A replay of an earlier send is still answered.
    expect(env.send('key-1', 'BenC4k9', 1).status).toBe(200);
  });

  it('a send that takes the day over 1,000 points is refused, and 1,000 exactly is allowed', () => {
    const env = setup();
    env.ana().balanceUnits = env.ana().sendableUnits = 4_000 * 4;
    expect(env.send('a', 'BenC4k9', 600).status).toBe(201);
    const over = env.send('b', 'BenC4k9', 401);
    expect(over.status).toBe(429);
    expect(body(over).code).toBe('send_limit_reached');
    expect(env.send('c', 'BenC4k9', 400).status).toBe(201);
  });

  it('the limit resets at midnight Manila: 15:59:59Z still counts, 16:00:00Z starts a new day', () => {
    const env = setup('2026-12-07T10:00:00Z');
    for (let i = 1; i <= 5; i++) env.send(`key-${i}`, 'BenC4k9', 1);
    env.setNow('2026-12-07T15:59:59Z');
    expect(env.send('late', 'BenC4k9', 1).status).toBe(429);
    env.setNow('2026-12-07T16:00:00Z');
    expect(env.send('next-day', 'BenC4k9', 1).status).toBe(201);
  });

  it('one account sending does not use up another account\'s day', () => {
    const env = setup();
    for (let i = 1; i <= 5; i++) env.send(`key-${i}`, 'BenC4k9', 1);
    env.ben().balanceUnits = env.ben().sendableUnits = 40;
    expect(env.send('ben-1', 'AnaR7x2', 1, 'ben').status).toBe(201);
  });
});

describe('the checks limiter (points-transfer): 10 a minute, 60 a day', () => {
  const headerOf = (answer: { headers?: Record<string, string> }) => Number(answer.headers?.['Retry-After']);

  it('AC14: the 61st check in a day is 429 too_many_requests with a Retry-After over an hour', () => {
    const env = setup('2026-12-07T05:00:00Z');
    for (let i = 0; i < 60; i++) {
      env.setNow(new Date(Date.parse('2026-12-07T05:00:00Z') + i * 2 * 60_000).toISOString());
      expect(body(env.preview('zzzzzzz', 5)).code, String(i)).toBe('recipient_not_found');
    }
    const sixtyFirst = env.preview('zzzzzzz', 5);
    expect(sixtyFirst.status).toBe(429);
    expect(body(sixtyFirst).code).toBe('too_many_requests');
    expect(headerOf(sixtyFirst)).toBeGreaterThan(3_600);
  });

  it('the 11th check inside a minute is 429 too_many_requests with a Retry-After of at most 60', () => {
    const env = setup();
    for (let i = 0; i < 10; i++) expect(env.preview('zzzzzzz', 5).status).toBe(404);
    const eleventh = env.preview('zzzzzzz', 5);
    expect(eleventh.status).toBe(429);
    expect(body(eleventh).code).toBe('too_many_requests');
    expect(headerOf(eleventh)).toBeLessThanOrEqual(60);
    env.setNow('2026-12-07T05:01:01Z');
    expect(env.preview('zzzzzzz', 5).status).toBe(404);
  });

  it('is counted per account', () => {
    const env = setup();
    for (let i = 0; i < 11; i++) env.preview('zzzzzzz', 5);
    expect(env.preview('zzzzzzz', 5, 'ben').status).toBe(402);
  });
});

describe('history for transfers', () => {
  it('lists "Sent to" for the sender and "Received from" for the recipient, with counterparty names', () => {
    const env = setup();
    env.send('key-1', 'BenC4k9', 50);
    const anaTop = body(env.call('ana', 'GET', '/points/transactions', null, 'per_page=1')).results?.[0];
    expect(anaTop).toMatchObject({ type: 'transfer_out', units: -200, counterparty_name: 'Ben C.', sendable_after_units: 368 });
    const benTop = body(env.call('ben', 'GET', '/points/transactions')).results?.[0];
    expect(benTop).toMatchObject({ type: 'transfer_in', units: 200, counterparty_name: 'Ana R.', sendable_after_units: 0 });
  });

  it('AC28: search matches the counterparty name as well as the exam name', () => {
    const env = setup();
    env.send('key-1', 'BenC4k9', 50);
    const byName = body(env.call('ana', 'GET', '/points/transactions', null, 'search=ben')).results ?? [];
    expect(byName).toHaveLength(1);
    expect(byName[0].type).toBe('transfer_out');
    expect((body(env.call('ana', 'GET', '/points/transactions', null, 'search=pharmacology')).results ?? []).every((row) => row.type === 'exam_charge')).toBe(true);
  });

  it('names a deleted counterparty "a deleted account"', () => {
    const env = setup();
    env.send('key-1', 'BenC4k9', 50);
    expect(env.call('ben', 'DELETE', '/me').status).toBe(200);
    // AC21: Ana's sent row keeps the 7 characters; the counterparty is gone.
    expect(env.state.transfers[0].recipientPublicId).toBe('BenC4k9');
    const top = body(env.call('ana', 'GET', '/points/transactions', null, 'per_page=1')).results?.[0];
    expect(top?.counterparty_name).toBe('a deleted account');
  });

  it('keeps the other rows\' counterparty name null', () => {
    const env = setup();
    expect(body(env.call('ana', 'GET', '/points/transactions', null, 'per_page=1')).results?.[0].counterparty_name).toBeNull();
  });
});
