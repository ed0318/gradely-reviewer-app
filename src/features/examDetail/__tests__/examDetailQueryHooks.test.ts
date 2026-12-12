import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exam, ExamAttempt } from '@/db/records';

/**
 * The spec's per-hook rules for B5 (docs/specs/reviewer-query-layer.md) on `useExamDetail`: the keys, one read of each
 * on open, none on a plain return, a stale mark waits for the screen to be in front, `STALE` gives one re-read, and a
 * read that is left stops and sets nothing. The signal, the topic rename and a deleted exam are the saves that reach it.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/exams', () => ({ getExam: vi.fn() }));
vi.mock('@/db/repositories/attempts', () => ({ listAttemptsByExam: vi.fn() }));
vi.mock('@/db/repositories/topics', () => ({ getTopic: vi.fn() }));
vi.mock('@/features/progress/actions', () => ({ loadExamSummary: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { getExam } = await import('@/db/repositories/exams');
const { listAttemptsByExam } = await import('@/db/repositories/attempts');
const { getTopic } = await import('@/db/repositories/topics');
const { loadExamSummary } = await import('@/features/progress/actions');
const { invalidateQueries, invalidateQueriesExcept, updateQueryData, STALE } = await import('@/lib/query');
const { announceExamsChanged, EXAMS_SIGNAL_ROOTS } = await import('@/features/exams/examsChangeSignal');
const { useExamDetail } = await import('../hooks/useExamDetail');
const { examDetailKey, examScoresKey, readExamDetail } = await import('../queries');
const { flashcardCountKey } = await import('../flashcardCountQuery');

const EXAM: Exam = { id: 'e', topicId: 't', name: 'Drill', itemCount: 30, shuffleQuestions: false, shuffleChoices: false, createdAt: 1000 };
const ATTEMPT = { id: 'a1', examId: 'e', attemptNumber: 1, status: 'finished', finishedAt: 5000, score: 24, totalPoints: 30 } as ExamAttempt;
const SUMMARY = { stats: { tries: 1, bestFraction: 0.8, averageFraction: 0.8 }, chart: [{ attemptNumber: 1, percent: 80 }] };

const reads = () => ({ exam: vi.mocked(getExam).mock.calls.length, attempts: vi.mocked(listAttemptsByExam).mock.calls.length, scores: vi.mocked(loadExamSummary).mock.calls.length });

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.mocked(getExam).mockResolvedValue(EXAM);
  vi.mocked(listAttemptsByExam).mockResolvedValue([ATTEMPT]);
  vi.mocked(getTopic).mockResolvedValue({ title: 'Civil Service' } as never);
  vi.mocked(loadExamSummary).mockResolvedValue(SUMMARY);
});

describe('useExamDetail on the query layer', () => {
  it('holds the exam under [exams, detail, {examId}] and the scores under it', () => {
    expect(examDetailKey('e')).toEqual(['exams', 'detail', { examId: 'e' }]);
    expect(examScoresKey('e')).toEqual(['exams', 'detail', { examId: 'e' }, 'scores']);
    expect(flashcardCountKey('t')).toEqual(['questions', 'flashcards', { topicId: 't' }, 'count']);
  });

  it('reads the exam, its attempts and its scores once on open', async () => {
    renderHook(() => useExamDetail('e'));
    await settle();
    expect(reads()).toEqual({ exam: 1, attempts: 1, scores: 1 });
  });

  it('a return with nothing marked stale reads nothing', async () => {
    const hook = renderHook(() => useExamDetail('e'));
    await settle();
    hook.blur();
    hook.focus();
    await settle();
    expect(reads()).toEqual({ exam: 1, attempts: 1, scores: 1 });
  });

  it('a mark while another screen is on top reads nothing until the screen is back, then once each', async () => {
    const hook = renderHook(() => useExamDetail('e'));
    await settle();
    hook.blur();
    announceExamsChanged();
    await settle();
    expect(reads()).toEqual({ exam: 1, attempts: 1, scores: 1 });
    hook.focus();
    await settle();
    expect(reads()).toEqual({ exam: 2, attempts: 2, scores: 2 });
    hook.blur();
    hook.focus();
    await settle();
    expect(reads()).toEqual({ exam: 2, attempts: 2, scores: 2 });
  });

  it('the exams signal reads the screen in front at once, and another exam\'s detail is left alone', async () => {
    renderHook(() => useExamDetail('e'));
    await settle();
    invalidateQueries(['exams', 'detail', { examId: 'other' }]);
    await settle();
    expect(reads().exam).toBe(1);
    invalidateQueriesExcept([['exams', 'list']], EXAMS_SIGNAL_ROOTS);
    await settle();
    expect(reads()).toEqual({ exam: 2, attempts: 2, scores: 2 });
  });

  it('a topic rename marks the detail stale, and the new title shows on return', async () => {
    const hook = renderHook(() => useExamDetail('e'));
    await settle();
    hook.blur();
    vi.mocked(getTopic).mockResolvedValue({ title: 'Renamed' } as never);
    invalidateQueries(['exams', 'detail']);
    hook.focus();
    await settle();
    expect(hook.result.load).toMatchObject({ status: 'ready', topicTitle: 'Renamed' });
  });

  it('a topic deleted while the detail is behind: the exam is read again on return, with no topic title', async () => {
    const hook = renderHook(() => useExamDetail('e'));
    await settle();
    hook.blur();
    vi.mocked(getExam).mockResolvedValue({ ...EXAM, topicId: null });
    invalidateQueries('exams');
    hook.focus();
    await settle();
    expect(hook.result.load).toMatchObject({ status: 'ready', topicTitle: null });
  });

  it('an exam deleted while the detail is behind says missing on return', async () => {
    const hook = renderHook(() => useExamDetail('e'));
    await settle();
    hook.blur();
    vi.mocked(getExam).mockResolvedValue(null);
    announceExamsChanged();
    hook.focus();
    await settle();
    expect(hook.result.load.status).toBe('missing');
    expect(hook.result.view).toBeNull();
  });

  it('STALE gives one re-read of the query it names, and the exam\'s prefix names both', async () => {
    renderHook(() => useExamDetail('e'));
    await settle();
    updateQueryData(examScoresKey('e'), () => STALE);
    await settle();
    expect(reads()).toEqual({ exam: 1, attempts: 1, scores: 2 });
    updateQueryData(examDetailKey('e'), () => STALE);
    await settle();
    expect(reads()).toEqual({ exam: 2, attempts: 2, scores: 3 });
  });

  it('retryScores reads the scores again and the exam is not read', async () => {
    vi.mocked(loadExamSummary).mockRejectedValueOnce(new Error('disk'));
    const hook = renderHook(() => useExamDetail('e'));
    await settle();
    expect(hook.result.scores.status).toBe('error');
    hook.result.retryScores();
    await settle();
    expect(hook.result.scores.status).toBe('ready');
    expect(reads().exam).toBe(1);
  });

  it('a read that is left stops before its next statement, and sets nothing', async () => {
    const held = deferred<Exam | null>();
    vi.mocked(getExam).mockReturnValueOnce(held.promise);
    const heldScores = deferred<typeof SUMMARY>();
    vi.mocked(loadExamSummary).mockReturnValueOnce(heldScores.promise);
    const hook = renderHook(() => useExamDetail('e'));
    await settle();
    hook.unmount();
    held.resolve(EXAM);
    heldScores.resolve(SUMMARY);
    await settle();
    expect(reads().attempts).toBe(0);
    expect(console.warn).not.toHaveBeenCalled();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('readExamDetail given an aborted signal reads no attempts', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(readExamDetail('e', controller.signal)).rejects.toThrow();
    expect(reads().attempts).toBe(0);
  });

  it('the reads never touch src/api, so they work offline', () => {
    for (const file of ['../queries.ts', '../flashcardCountQuery.ts']) expect(readFileSync(new URL(file, import.meta.url), 'utf8')).not.toMatch(/from '@\/api/);
  });
});
