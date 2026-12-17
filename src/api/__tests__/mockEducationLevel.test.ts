import { beforeEach, describe, expect, it } from 'vitest';
import { handleMockRequest, type MockContext } from '../mock/mockServer';
import { ANA_ID, createSeedState, MOCK_LEVEL_CHANGE_POINTS } from '../mock/mockState';

/** POST /me/education-level on the dummy server, against reviewer-api's EducationLevelService rules. */

const KEY_A = '11111111-1111-4111-8111-111111111111';
const KEY_B = '22222222-2222-4222-8222-222222222222';
const KEY_C = '33333333-3333-4333-8333-333333333333';
const LEVEL_COST_UNITS = MOCK_LEVEL_CHANGE_POINTS * 4;

let context: MockContext;
let nextId = 0;

function signIn(): string {
  const answer = handleMockRequest(context, { method: 'POST', path: '/auth/login', query: new URLSearchParams(), body: { email: 'ana@example.com', password: 'reviewer123' }, token: null });
  return (answer.body as { result: { token: string } }).result.token;
}

type Answer = { status: number; body: { success: boolean; code?: string; errors?: Record<string, string[]>; result?: Record<string, unknown> } };
const call = (token: string, method: string, path: string, body: Record<string, unknown> | null, idempotencyKey: string | null = null) =>
  handleMockRequest(context, { method, path, query: new URLSearchParams(), body, token, idempotencyKey }) as Answer;
const setLevel = (token: string, body: Record<string, unknown>, key: string | null = KEY_A) => call(token, 'POST', '/me/education-level', body, key);
const readMe = (token: string) => call(token, 'GET', '/me', null).body.result as Record<string, unknown>;
const ana = () => context.state.users.find((user) => user.id === ANA_ID)!;

let token: string;
beforeEach(() => {
  nextId = 0;
  context = { state: createSeedState(), createId: () => `id-${++nextId}`, now: () => new Date('2026-12-18T10:00:00Z') };
  token = signIn();
});

describe('GET /me', () => {
  it('has no level yet, and the price of a change', () => {
    expect(readMe(token)).toMatchObject({ education_level: null, education_level_other: null, level_change_points: 50 });
  });
});

describe('the first level', () => {
  it('is free, and GET /me then returns it', () => {
    const before = ana().balanceUnits;
    const answer = setLevel(token, { level: 'high_school' });
    expect(answer.status).toBe(200);
    expect(answer.body.result).toMatchObject({ education_level: 'high_school', education_level_other: null, outcome: 'first_set', charge_id: null, units_charged: 0, balance_units: before, is_replay: false });
    expect(readMe(token)).toMatchObject({ education_level: 'high_school' });
    expect(ana().balanceUnits).toBe(before);
  });

  it('keeps the text typed under other', () => {
    expect(setLevel(token, { level: 'other', other_text: '  Driving test ' }).body.result).toMatchObject({ outcome: 'first_set', education_level: 'other', education_level_other: 'Driving test' });
    expect(readMe(token)).toMatchObject({ education_level: 'other', education_level_other: 'Driving test' });
  });
});

describe('the same level again', () => {
  it('changes nothing and charges nothing', () => {
    setLevel(token, { level: 'college' }, KEY_A);
    const balance = ana().balanceUnits;
    const answer = setLevel(token, { level: 'college' }, KEY_B);
    expect(answer.body.result).toMatchObject({ outcome: 'unchanged', charge_id: null, units_charged: 0 });
    expect(ana().balanceUnits).toBe(balance);
    expect(context.state.transactions.filter((row) => row.type === 'education_level_change')).toHaveLength(0);
  });

  it('saves an edited other text for free', () => {
    setLevel(token, { level: 'other', other_text: 'Driving test' }, KEY_A);
    const answer = setLevel(token, { level: 'other', other_text: 'Pilot exam' }, KEY_B);
    expect(answer.body.result).toMatchObject({ outcome: 'unchanged', education_level_other: 'Pilot exam', units_charged: 0 });
    expect(readMe(token)).toMatchObject({ education_level_other: 'Pilot exam' });
  });
});

describe('a different level', () => {
  it('charges 50 points as one education_level_change row, and GET /me returns the new level', () => {
    setLevel(token, { level: 'high_school' }, KEY_A);
    const before = ana().balanceUnits;
    const answer = setLevel(token, { level: 'college' }, KEY_B);
    expect(answer.status).toBe(200);
    expect(answer.body.result).toMatchObject({ education_level: 'college', outcome: 'changed', units_charged: LEVEL_COST_UNITS, balance_units: before - LEVEL_COST_UNITS, is_replay: false });
    expect(readMe(token)).toMatchObject({ education_level: 'college', education_level_other: null, balance_units: before - LEVEL_COST_UNITS });
    const rows = context.state.transactions.filter((row) => row.type === 'education_level_change');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ units: -LEVEL_COST_UNITS, idempotencyKey: KEY_B });
    expect(answer.body.result?.charge_id).toBe(rows[0].id);
  });

  it('clears the other text when leaving other', () => {
    setLevel(token, { level: 'other', other_text: 'Driving test' }, KEY_A);
    setLevel(token, { level: 'elementary' }, KEY_B);
    expect(readMe(token)).toMatchObject({ education_level: 'elementary', education_level_other: null });
  });

  it('answers 402 insufficient_points and changes nothing when the balance is short', () => {
    setLevel(token, { level: 'high_school' }, KEY_A);
    ana().balanceUnits = LEVEL_COST_UNITS - 1;
    const answer = setLevel(token, { level: 'college' }, KEY_B);
    expect(answer.status).toBe(402);
    expect(answer.body).toMatchObject({ success: false, code: 'insufficient_points' });
    expect(readMe(token)).toMatchObject({ education_level: 'high_school', balance_units: LEVEL_COST_UNITS - 1 });
  });

  it('is charged once for a retry under the same key, which answers as a replay with the first charge', () => {
    setLevel(token, { level: 'high_school' }, KEY_A);
    const first = setLevel(token, { level: 'college' }, KEY_B);
    const balance = ana().balanceUnits;
    const retry = setLevel(token, { level: 'college' }, KEY_B);
    expect(retry.status).toBe(200);
    expect(retry.body.result).toMatchObject({ outcome: 'changed', is_replay: true, charge_id: first.body.result?.charge_id, units_charged: LEVEL_COST_UNITS, balance_units: balance });
    expect(ana().balanceUnits).toBe(balance);
    expect(context.state.transactions.filter((row) => row.type === 'education_level_change')).toHaveLength(1);
  });

  it('answers 409 idempotency_key_reused for a key that made another kind of row', () => {
    setLevel(token, { level: 'high_school' }, KEY_A);
    call(token, 'POST', '/exams/charge', { idempotency_key: KEY_C, exam_name: 'Quiz', item_count: 5 });
    const answer = setLevel(token, { level: 'college' }, KEY_C);
    expect(answer.status).toBe(409);
    expect(answer.body).toMatchObject({ success: false, code: 'idempotency_key_reused' });
    expect(readMe(token)).toMatchObject({ education_level: 'high_school' });
  });
});

describe('refused requests (422 validation_failed)', () => {
  const cases: Array<[string, Record<string, unknown>, string | null, string]> = [
    ['no level', {}, KEY_A, 'level'],
    ['an unknown level', { level: 'graduate' }, KEY_A, 'level'],
    ['other without a text', { level: 'other' }, KEY_A, 'other_text'],
    ['other with a blank text', { level: 'other', other_text: '   ' }, KEY_A, 'other_text'],
    ['a text over 60 characters', { level: 'other', other_text: 'x'.repeat(61) }, KEY_A, 'other_text'],
    ['a text with another level', { level: 'college', other_text: 'nope' }, KEY_A, 'other_text'],
    ['no Idempotency-Key header', { level: 'college' }, null, 'idempotency_key'],
    ['a key that is not a UUID', { level: 'college' }, 'not-a-uuid', 'idempotency_key'],
  ];
  it.each(cases)('%s', (_name, body, key, field) => {
    const answer = setLevel(token, body, key);
    expect(answer.status).toBe(422);
    expect(answer.body).toMatchObject({ success: false, code: 'validation_failed' });
    expect(Object.keys(answer.body.errors ?? {})).toContain(field);
    expect(readMe(token)).toMatchObject({ education_level: null });
  });

  it('accepts a text of exactly 60 characters', () => {
    expect(setLevel(token, { level: 'other', other_text: 'x'.repeat(60) }).status).toBe(200);
  });
});

describe('PATCH /me', () => {
  it('does not take the level', () => {
    setLevel(token, { level: 'high_school' });
    call(token, 'PATCH', '/me', { first_name: 'Ana', last_name: 'Reyes', education_level: 'college' });
    expect(readMe(token)).toMatchObject({ education_level: 'high_school' });
  });
});
