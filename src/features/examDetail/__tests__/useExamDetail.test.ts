import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttemptStatus, Exam, ExamAttempt } from '@/db/records';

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
const { announceExamsChanged } = await import('@/features/exams/examsChangeSignal');
const { useExamDetail } = await import('../hooks/useExamDetail');

const EXAM: Exam = { id: 'e', topicId: 't', name: 'Drill', itemCount: 30, shuffleQuestions: false, shuffleChoices: false, createdAt: 1000 };
const attempt = (attemptNumber: number, status: AttemptStatus): ExamAttempt => ({
  id: `a${attemptNumber}`,
  examId: 'e',
  attemptNumber,
  chargeId: `c${attemptNumber}`,
  chargeAttemptedAt: null,
  unitsCharged: 30,
  scheduledAt: null,
  remindMinutesBefore: null,
  notificationId: null,
  startedAt: null,
  finishedAt: status === 'finished' ? 5000 : null,
  score: status === 'finished' ? 24 : null,
  totalPoints: status === 'finished' ? 30 : null,
  status,
  sourceAttemptId: null,
  onlyMissed: false,
  currentPosition: 0,
  elapsedSeconds: 60,
});
const SUMMARY = { stats: { tries: 1, bestFraction: 0.8, averageFraction: 0.8 }, chart: [{ attemptNumber: 1, percent: 80 }] };

const readExam = vi.mocked(getExam);
const readAttempts = vi.mocked(listAttemptsByExam);
const readTopic = vi.mocked(getTopic);
const readSummary = vi.mocked(loadExamSummary);

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  readExam.mockResolvedValue(EXAM);
  readAttempts.mockResolvedValue([attempt(1, 'finished')]);
  readTopic.mockResolvedValue({ title: 'Civil Service - Numerical' } as never);
  readSummary.mockResolvedValue(SUMMARY);
});

describe('useExamDetail', () => {
  it('reads the exam, its topic title, its attempts and its scores, then works out the view', async () => {
    const hook = renderHook(() => useExamDetail('e'));
    expect(hook.result.load.status).toBe('loading');
    expect(hook.result.view).toBeNull();
    await settle();
    expect(hook.result.load).toMatchObject({ status: 'ready', topicTitle: 'Civil Service - Numerical' });
    expect(hook.result.scores).toEqual({ status: 'ready', summary: SUMMARY });
    expect(hook.result.view?.footer.kind).toBe('retake');
    expect(hook.result.view?.history).toHaveLength(1);
    expect(readAttempts).toHaveBeenCalledTimes(1);
  });

  it('says the topic is gone with a null title, and reads no topic for an exam with none', async () => {
    readTopic.mockResolvedValue(null);
    const hook = renderHook(() => useExamDetail('e'));
    await settle();
    expect(hook.result.load).toMatchObject({ status: 'ready', topicTitle: null });
    readExam.mockResolvedValue({ ...EXAM, topicId: null });
    readTopic.mockClear();
    announceExamsChanged();
    await settle();
    expect(readTopic).not.toHaveBeenCalled();
  });

  it('says missing for an exam that does not exist', async () => {
    readExam.mockResolvedValue(null);
    const hook = renderHook(() => useExamDetail('e'));
    await settle();
    expect(hook.result.load.status).toBe('missing');
    expect(readAttempts).not.toHaveBeenCalled();
  });

  it('says error when the exam cannot be read, and retryExam reads again', async () => {
    readAttempts.mockRejectedValueOnce(new Error('disk'));
    const hook = renderHook(() => useExamDetail('e'));
    await settle();
    expect(hook.result.load.status).toBe('error');
    hook.result.retryExam();
    expect(hook.result.load.status).toBe('loading');
    await settle();
    expect(hook.result.load.status).toBe('ready');
  });

  it('a scores read that fails leaves the exam standing, and retryScores reads it again', async () => {
    readSummary.mockRejectedValueOnce(new Error('disk'));
    const hook = renderHook(() => useExamDetail('e'));
    await settle();
    expect(hook.result.load.status).toBe('ready');
    expect(hook.result.scores.status).toBe('error');
    hook.result.retryScores();
    expect(hook.result.scores.status).toBe('loading');
    await settle();
    expect(hook.result.scores.status).toBe('ready');
  });

  it('reads again when an exam changes elsewhere, and on reload, keeping what is on screen meanwhile', async () => {
    const hook = renderHook(() => useExamDetail('e'));
    await settle();
    const held = deferred<ExamAttempt[]>();
    readAttempts.mockReturnValueOnce(held.promise);
    hook.result.reload();
    await settle();
    expect(hook.result.load.status).toBe('ready');
    held.resolve([attempt(1, 'finished'), attempt(2, 'charging')]);
    await settle();
    expect(hook.result.view?.card?.kind).toBe('charging');
    expect(hook.result.view?.footer.kind).toBe('none');
    readAttempts.mockResolvedValue([attempt(1, 'finished'), attempt(2, 'finished')]);
    announceExamsChanged();
    await settle();
    expect(hook.result.view?.history).toHaveLength(2);
  });

  it('keeps what is on screen when a later read fails', async () => {
    const hook = renderHook(() => useExamDetail('e'));
    await settle();
    readAttempts.mockRejectedValueOnce(new Error('disk'));
    hook.result.reload();
    await settle();
    expect(hook.result.load.status).toBe('ready');
  });

  it('drops a read that a newer one replaced', async () => {
    const first = deferred<ExamAttempt[]>();
    readAttempts.mockReturnValueOnce(first.promise).mockResolvedValueOnce([attempt(1, 'finished'), attempt(2, 'in_progress')]);
    const hook = renderHook(() => useExamDetail('e'));
    await settle();
    hook.result.reload();
    await settle();
    first.resolve([attempt(1, 'finished')]);
    await settle();
    expect(hook.result.view?.footer.kind).toBe('continue');
  });

  it('sets no state after the screen has gone', async () => {
    const held = deferred<ExamAttempt[]>();
    const heldScores = deferred<typeof SUMMARY>();
    readAttempts.mockReturnValueOnce(held.promise);
    readSummary.mockReturnValueOnce(heldScores.promise);
    const hook = renderHook(() => useExamDetail('e'));
    await settle();
    hook.unmount();
    held.resolve([attempt(1, 'finished')]);
    heldScores.resolve(SUMMARY);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('does not read while another screen is on top', async () => {
    const hook = renderHook(() => useExamDetail('e'));
    await settle();
    hook.blur();
    readAttempts.mockClear();
    announceExamsChanged();
    await settle();
    expect(readAttempts).not.toHaveBeenCalled();
    hook.focus();
    await settle();
    expect(readAttempts).toHaveBeenCalledTimes(1);
  });
});
