import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/api/errors', () => ({
  ApiError: class ApiError extends Error {
    constructor(readonly status: number) {
      super(`status ${status}`);
    }
  },
}));
vi.mock('@/api/educationLevel', () => ({ requestEducationLevel: vi.fn() }));

const { requestEducationLevel } = await import('@/api/educationLevel');
const { ApiError } = await import('@/api/errors');
const { changeEducationLevel, isDefiniteRefusal } = await import('../changeEducationLevel');

const refusal = (status: number) => new (ApiError as unknown as new (status: number) => Error)(status);

beforeEach(() => vi.clearAllMocks());

describe('changing the education level', () => {
  it('sends the level with the expected level and one idempotency key, and touches nothing else', async () => {
    const answer = { outcome: 'changed', level: 'high_school', otherText: null, balanceUnits: 40, sendableUnits: 8 };
    vi.mocked(requestEducationLevel).mockResolvedValue(answer as never);
    const result = await changeEducationLevel({ level: 'high_school', otherText: null, expectedLevel: 'elementary', idempotencyKey: 'key-1' });
    expect(result).toBe(answer);
    expect(requestEducationLevel).toHaveBeenCalledWith({ level: 'high_school', otherText: null, expectedLevel: 'elementary', idempotencyKey: 'key-1', signal: undefined });
  });

  it('lets a failure through unchanged, so the caller can keep its key for the retry', async () => {
    vi.mocked(requestEducationLevel).mockRejectedValue(new Error('offline'));
    await expect(changeEducationLevel({ level: 'college', otherText: null, expectedLevel: 'elementary', idempotencyKey: 'key-2' })).rejects.toThrow('offline');
  });

  it('tells a definite refusal from everything else', () => {
    for (const status of [400, 402, 409, 422, 429]) expect(isDefiniteRefusal(refusal(status))).toBe(true);
    expect(isDefiniteRefusal(refusal(500))).toBe(false);
    expect(isDefiniteRefusal(new Error('offline'))).toBe(false);
  });
});
