import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReviewedExam } from '@/db/repositories/exams';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/exams', () => ({ listReviewedExamsPage: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { listReviewedExamsPage } = await import('@/db/repositories/exams');
const { announceExamsChanged } = await import('../examsChangeSignal');
const { useContinueReviewing } = await import('../hooks/useContinueReviewing');

const list = vi.mocked(listReviewedExamsPage);
const EXAM: ReviewedExam = { examId: 'a', name: 'Algebra', itemCount: 10, finishedAttemptCount: 1, bestFraction: 1, lastAttemptId: 'a1', lastScore: 10, lastTotalPoints: 10, lastFinishedAt: 100 };

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('useContinueReviewing', () => {
  it('reads the first page with the limit it was given', async () => {
    list.mockResolvedValue([EXAM]);
    const hook = renderHook(() => useContinueReviewing(3));
    expect(hook.result.status).toBe('loading');
    await settle();
    expect(list).toHaveBeenCalledWith(expect.anything(), { limit: 3, offset: 0 });
    expect(hook.result.status).toBe('ready');
    expect(hook.result.exams).toEqual([EXAM]);
  });

  it('reads again when an exam changes elsewhere', async () => {
    list.mockResolvedValue([EXAM]);
    const hook = renderHook(() => useContinueReviewing(3));
    await settle();
    list.mockResolvedValue([EXAM, { ...EXAM, examId: 'b' }]);
    announceExamsChanged();
    await settle();
    expect(hook.result.exams).toHaveLength(2);
  });

  it('says error when the first read fails, and retry reads again', async () => {
    list.mockRejectedValueOnce(new Error('disk'));
    const hook = renderHook(() => useContinueReviewing(3));
    await settle();
    expect(hook.result.status).toBe('error');
    list.mockResolvedValue([EXAM]);
    hook.result.retry();
    expect(hook.result.status).toBe('retrying');
    await settle();
    expect(hook.result.status).toBe('ready');
    expect(hook.result.exams).toEqual([EXAM]);
  });

  it('ignores a read that finishes after the screen has gone', async () => {
    list.mockResolvedValue([EXAM]);
    const hook = renderHook(() => useContinueReviewing(3));
    hook.unmount();
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
  it('a Try again that fails again shows the error again, with no stale rows', async () => {
    list.mockRejectedValue(new Error('disk'));
    const hook = renderHook(() => useContinueReviewing(3));
    await settle();
    hook.result.retry();
    expect(hook.result.status).toBe('retrying');
    await settle();
    expect(list).toHaveBeenCalledTimes(2);
    expect(hook.result.status).toBe('error');
    expect(hook.result.exams).toEqual([]);
    // And the next one can still succeed.
    list.mockResolvedValue([EXAM]);
    hook.result.retry();
    await settle();
    expect(hook.result.status).toBe('ready');
  });

  it('sets nothing when the screen closes while a Try again is still reading', async () => {
    list.mockRejectedValueOnce(new Error('disk'));
    const hook = renderHook(() => useContinueReviewing(3));
    await settle();
    const pending = deferred<ReviewedExam[]>();
    list.mockReturnValue(pending.promise);
    hook.result.retry();
    await settle();
    expect(list).toHaveBeenCalledTimes(2);
    hook.unmount();
    pending.resolve([EXAM]);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('sets nothing when a Try again read fails after the screen closed', async () => {
    list.mockRejectedValueOnce(new Error('disk'));
    const hook = renderHook(() => useContinueReviewing(3));
    await settle();
    const pending = deferred<ReviewedExam[]>();
    list.mockReturnValue(pending.promise);
    hook.result.retry();
    await settle();
    hook.unmount();
    pending.reject(new Error('disk'));
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('two quick Try again taps: only the last read is shown, whatever order they answer in', async () => {
    list.mockRejectedValueOnce(new Error('disk'));
    const hook = renderHook(() => useContinueReviewing(3));
    await settle();
    const first = deferred<ReviewedExam[]>();
    const second = deferred<ReviewedExam[]>();
    list.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    hook.result.retry();
    await settle();
    hook.result.retry();
    await settle();
    second.resolve([{ ...EXAM, examId: 'new' }]);
    await settle();
    first.resolve([{ ...EXAM, examId: 'stale' }]);
    await settle();
    expect(hook.result.exams.map((item) => item.examId)).toEqual(['new']);
  });

  it('keeps the rows on screen when a later re-read fails (coming back to Home)', async () => {
    list.mockResolvedValueOnce([EXAM]);
    const hook = renderHook(() => useContinueReviewing(3));
    await settle();
    list.mockRejectedValueOnce(new Error('disk'));
    // An exam changed while Home was behind: the re-read waits for Home to come back to the front.
    hook.blur();
    announceExamsChanged();
    hook.focus();
    await settle();
    expect(list).toHaveBeenCalledTimes(2);
    expect(hook.result.status).toBe('ready');
    expect(hook.result.exams).toEqual([EXAM]);
  });

  it('shows the empty list (not an error) for a phone with no exam taken', async () => {
    list.mockResolvedValue([]);
    const hook = renderHook(() => useContinueReviewing(3));
    await settle();
    expect(hook.result.status).toBe('ready');
    expect(hook.result.exams).toEqual([]);
  });
});
