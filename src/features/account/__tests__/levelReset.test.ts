import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: string[] = [];
type Mark = { accountId: string; level: string; otherText: string | null; idempotencyKey: string; erasedAt?: number };
let pending: Mark | null = null;
let isMarkWritable = true;
let serverLevel: string | null = null;
let serverOtherText: string | null = null;
let isMeReachable = true;

vi.mock('@/api/errors', () => ({
  ApiError: class ApiError extends Error {
    constructor(readonly status: number) {
      super(`status ${status}`);
    }
  },
}));
vi.mock('@/api/educationLevel', () => ({ requestEducationLevel: vi.fn() }));
vi.mock('@/api/auth', () => ({
  fetchMe: vi.fn(async () => {
    calls.push('get me');
    if (!isMeReachable) throw new Error('offline');
    return { educationLevel: serverLevel, educationLevelOther: serverOtherText, balanceUnits: 40, sendableUnits: 8 };
  }),
}));
vi.mock('@/db/client', () => ({ queueWrite: vi.fn(async (work: (database: unknown) => Promise<unknown>) => work({})) }));
vi.mock('@/db/repositories/localData', () => ({ eraseStudyDataForLevelReset: vi.fn(async () => void calls.push('erase rows')) }));
vi.mock('@/features/preferences/preferenceFiles', () => ({ readPreferences: vi.fn(async () => ({ pendingLevelReset: pending })) }));
vi.mock('@/features/preferences/preferenceActions', () => ({
  markLevelResetErased: vi.fn(async (erasedAt: number) => {
    if (!pending) return;
    calls.push('erased noted');
    pending = { ...pending, erasedAt };
  }),
  saveLevelResetPending: vi.fn(async (value: Mark | null) => {
    if (value && !isMarkWritable) throw new Error('disk full');
    calls.push(value ? 'mark set' : 'mark cleared');
    pending = value;
  }),
}));
vi.mock('@/features/study/studyFiles', () => ({ deleteStudyProgressFiles: vi.fn(async () => void calls.push('erase files')) }));
vi.mock('@/notifications/examReminders', () => ({ cancelHeldExamReminders: vi.fn(async () => void calls.push('cancel reminders')) }));
vi.mock('@/lib/query/queryInvalidation', () => ({ invalidateQueries: vi.fn(() => void calls.push('invalidate')) }));
vi.mock('@/lib/serverClock', () => ({ serverNow: () => 1000 }));

const { requestEducationLevel } = await import('@/api/educationLevel');
const { ApiError } = await import('@/api/errors');
const { changeEducationLevel, finishPendingLevelReset, isDefiniteRefusal } = await import('../levelReset');

const answer = (outcome: 'first_set' | 'changed' | 'unchanged') => ({ level: 'college', otherText: null, outcome, chargeId: null, unitsCharged: 0, balanceUnits: 10, isReplay: false });
const PAID = { accountId: 'user-1', level: 'college' as const, otherText: null, expectedLevel: 'high_school' as const, idempotencyKey: 'key-1', isPaidChange: true };
const MARK: Mark = { accountId: 'user-1', level: 'college', otherText: null, idempotencyKey: 'key-1' };
const ERASE = ['cancel reminders', 'erase rows', 'erase files', 'invalidate'];
const refuseWith = (status: number) => new (ApiError as unknown as new (status: number) => Error)(status);
const reply = (outcome: 'first_set' | 'changed' | 'unchanged') =>
  vi.mocked(requestEducationLevel).mockImplementation(async () => {
    calls.push('request');
    return answer(outcome) as never;
  });
const fail = (error: Error) =>
  vi.mocked(requestEducationLevel).mockImplementation(async () => {
    calls.push('request');
    throw error;
  });

describe('changing the education level', () => {
  beforeEach(() => {
    calls.length = 0;
    pending = null;
    isMarkWritable = true;
    vi.mocked(requestEducationLevel).mockReset();
  });

  it('writes the owned mark before the charge, then erases, notes the erase and clears it, in that order', async () => {
    reply('changed');
    await changeEducationLevel(PAID);
    expect(calls).toEqual(['mark set', 'request', ...ERASE, 'erased noted', 'mark cleared']);
  });

  it('sends the phone\'s current level as the expected level, and the mark already names the signed-in account', async () => {
    let markWhenSent: Mark | null = null;
    vi.mocked(requestEducationLevel).mockImplementation(async () => {
      markWhenSent = pending;
      return answer('changed') as never;
    });
    await changeEducationLevel(PAID);
    expect(vi.mocked(requestEducationLevel)).toHaveBeenCalledWith({ level: 'college', otherText: null, expectedLevel: 'high_school', idempotencyKey: 'key-1', signal: undefined });
    expect(markWhenSent).toEqual(MARK);
  });

  it('sends the expected level on a first pick (null) and a free Other-text edit, with no mark and no erase', async () => {
    reply('first_set');
    await changeEducationLevel({ ...PAID, expectedLevel: null, isPaidChange: false });
    reply('unchanged');
    await changeEducationLevel({ ...PAID, expectedLevel: 'college', isPaidChange: false });
    expect(calls).toEqual(['request', 'request']);
    expect(vi.mocked(requestEducationLevel).mock.calls.map(([sent]) => sent.expectedLevel)).toEqual([null, 'college']);
  });

  it('never sends the request when the mark cannot be written', async () => {
    isMarkWritable = false;
    reply('changed');
    await expect(changeEducationLevel(PAID)).rejects.toThrow('disk full');
    expect(calls).toEqual([]);
  });

  it.each([400, 401, 402, 403, 409, 422, 429])('clears the mark and erases nothing when the server refuses with %i', async (status) => {
    fail(refuseWith(status));
    await expect(changeEducationLevel(PAID)).rejects.toThrow();
    expect(calls).toEqual(['mark set', 'request', 'mark cleared']);
    expect(pending).toBeNull();
  });

  it.each([
    ['no answer at all', new Error('offline')],
    ['status 0', refuseWith(0)],
    ['a 200 with a body that cannot be read', refuseWith(200)],
    ['a 500', refuseWith(500)],
    ['a 503', refuseWith(503)],
  ])('keeps the mark with its key after %s, since the charge may have happened', async (_name, error) => {
    fail(error);
    await expect(changeEducationLevel(PAID)).rejects.toThrow();
    expect(pending).toEqual(MARK);
    expect(calls).toEqual(['mark set', 'request']);
  });

  it('tells a definite refusal from everything else', () => {
    expect(isDefiniteRefusal(refuseWith(409))).toBe(true);
    expect(isDefiniteRefusal(refuseWith(500))).toBe(false);
    expect(isDefiniteRefusal(refuseWith(0))).toBe(false);
    expect(isDefiniteRefusal(new Error('offline'))).toBe(false);
  });

  it('still clears the mark when noting the erase fails', async () => {
    reply('changed');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { markLevelResetErased } = await import('@/features/preferences/preferenceActions');
    vi.mocked(markLevelResetErased).mockRejectedValueOnce(new Error('disk full'));
    await changeEducationLevel(PAID);
    expect(calls).toEqual(['mark set', 'request', ...ERASE, 'mark cleared']);
    warn.mockRestore();
  });
});

describe('finishing a level change the app was closed in', () => {
  beforeEach(() => {
    calls.length = 0;
    pending = { ...MARK };
    serverLevel = 'high_school';
    serverOtherText = null;
    isMeReachable = true;
    vi.mocked(requestEducationLevel).mockReset();
  });

  it('erases once, notes it and clears, without sending, when the server already holds the pending level (the charge happened)', async () => {
    serverLevel = 'college';
    const result = await finishPendingLevelReset('user-1');
    expect(result).toEqual({ level: 'college', otherText: null, balanceUnits: 40, sendableUnits: 8 });
    expect(vi.mocked(requestEducationLevel)).not.toHaveBeenCalled();
    expect(calls).toEqual(['get me', ...ERASE, 'erased noted', 'mark cleared']);
    expect(pending).toBeNull();
  });

  it('clears the mark and never sends or erases when the server still has the old level (nothing was charged)', async () => {
    expect(await finishPendingLevelReset('user-1')).toBeNull();
    expect(vi.mocked(requestEducationLevel)).not.toHaveBeenCalled();
    expect(calls).toEqual(['get me', 'mark cleared']);
    expect(pending).toBeNull();
  });

  it('treats a different Other text as not charged', async () => {
    pending = { ...MARK, level: 'other', otherText: 'Civil service' };
    serverLevel = 'other';
    serverOtherText = 'TESDA';
    expect(await finishPendingLevelReset('user-1')).toBeNull();
    expect(calls).toEqual(['get me', 'mark cleared']);
  });

  it('erases when the level and the Other text both match', async () => {
    pending = { ...MARK, level: 'other', otherText: 'Civil service' };
    serverLevel = 'other';
    serverOtherText = 'Civil service';
    expect(await finishPendingLevelReset('user-1')).toMatchObject({ level: 'other', otherText: 'Civil service' });
    expect(calls).toEqual(['get me', ...ERASE, 'erased noted', 'mark cleared']);
  });

  it('only clears a mark whose erase is already noted, with no read of /me and no second erase', async () => {
    pending = { ...MARK, erasedAt: 900 };
    serverLevel = 'college';
    expect(await finishPendingLevelReset('user-1')).toBeNull();
    expect(calls).toEqual(['mark cleared']);
    expect(pending).toBeNull();
  });

  it('clears another account\'s mark without asking the server, sending or erasing', async () => {
    serverLevel = 'college';
    expect(await finishPendingLevelReset('user-2')).toBeNull();
    expect(vi.mocked(requestEducationLevel)).not.toHaveBeenCalled();
    expect(calls).toEqual(['mark cleared']);
    expect(pending).toBeNull();
  });

  it('does nothing without a mark, and does not even ask the server', async () => {
    pending = null;
    expect(await finishPendingLevelReset('user-1')).toBeNull();
    expect(calls).toEqual([]);
  });

  it('keeps the mark, sends nothing and erases nothing when the server cannot be asked', async () => {
    isMeReachable = false;
    expect(await finishPendingLevelReset('user-1')).toBeNull();
    expect(pending).not.toBeNull();
    expect(calls).toEqual(['get me']);
  });
});
