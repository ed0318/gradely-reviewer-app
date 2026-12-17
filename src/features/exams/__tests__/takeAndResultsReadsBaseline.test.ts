import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttemptAnswer, AttemptQuestion } from '@/db/records';
import { buildAttempt, buildExam } from '@/db/testing/fixtures';

/**
 * Baseline for the query-layer move (docs/specs/reviewer-query-layer.md, T7). Take and Results read once
 * when they open and never again while open: Take keeps its own answers, and Results shows an essay mark in
 * place. Their own saves announce that exams changed (start, submit, mark), so once that signal invalidates
 * the whole `exams` root, these keys (`['exams','attempt']`, `['exams','results']`) must not re-read on it,
 * or Take could navigate twice after a submit and Results could flip a fresh mark back. These tests pin
 * that the signal does not reach them today.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/exams', () => ({ getAttemptWithExam: vi.fn(), countExamAttempts: vi.fn(async () => 1) }));
vi.mock('@/db/repositories/attempts', () => ({ findBestOtherFinishedAttempt: vi.fn(async () => null), findPreviousFinishedAttempt: vi.fn(async () => null) }));
vi.mock('../attemptActions', () => ({ beginAttempt: vi.fn(), readAttemptContent: vi.fn(), markEssay: vi.fn() }));
vi.mock('../actions', () => ({ removeExam: vi.fn(async () => true), savePendingRetake: vi.fn() }));
vi.mock('../hooks/useChargeFlow', () => ({ useChargeFlow: () => ({ state: { kind: 'idle' }, isBusy: false, begin: vi.fn(), dismiss: vi.fn(), retry: vi.fn() }) }));
vi.mock('@/features/exams/hooks/useSpendConfirmation', () => import('@/testing/spendConfirmationStub'));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { router } = await import('@/testing/expoRouterStub');
const { getAttemptWithExam } = await import('@/db/repositories/exams');
const { beginAttempt, readAttemptContent, markEssay } = await import('../attemptActions');
const { announceExamsChanged } = await import('../examsChangeSignal');
const { useAttemptToTake } = await import('../hooks/useAttemptToTake');
const { useResults } = await import('../hooks/useResults');

const EXAM = buildExam({ id: 'e1', name: 'Algebra' });
const QUESTION: AttemptQuestion = { id: 'aq1', attemptId: 'a1', position: 1, type: 'essay', question: 'Explain', point: 2, answer: null, choices: null };
const ANSWER: AttemptAnswer = { id: 'ans1', attemptQuestionId: 'aq1', givenAnswer: 'Because', isCorrect: null, isFlagged: true };
const found = (status: 'ready' | 'in_progress' | 'charging' | 'finished') => ({ exam: EXAM, attempt: buildAttempt({ id: 'a1', examId: 'e1', status }) });

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.mocked(readAttemptContent).mockResolvedValue({ questions: [QUESTION], answers: [ANSWER] });
  vi.mocked(markEssay).mockResolvedValue({ score: 2, totalPoints: 2 } as Awaited<ReturnType<typeof markEssay>>);
});

describe('useAttemptToTake (baseline before the query layer)', () => {
  it('starts an attempt that was not started, then reads its questions and the answers given', async () => {
    vi.mocked(getAttemptWithExam).mockResolvedValue(found('ready'));
    const hook = renderHook(() => useAttemptToTake('a1', 0));
    await settle();
    expect(beginAttempt).toHaveBeenCalledWith('a1');
    expect(hook.result).toMatchObject({ status: 'ready', exam: EXAM, questions: [QUESTION], given: { aq1: { given: 'Because', isFlagged: true } } });
  });

  it('resumes an attempt in progress without starting it again', async () => {
    vi.mocked(getAttemptWithExam).mockResolvedValue(found('in_progress'));
    const hook = renderHook(() => useAttemptToTake('a1', 0));
    await settle();
    expect(beginAttempt).not.toHaveBeenCalled();
    expect(hook.result.status).toBe('ready');
  });

  it('says waiting for an attempt still being charged, and reads no questions', async () => {
    vi.mocked(getAttemptWithExam).mockResolvedValue(found('charging'));
    const hook = renderHook(() => useAttemptToTake('a1', 0));
    await settle();
    expect(hook.result).toEqual({ status: 'waiting' });
    expect(readAttemptContent).not.toHaveBeenCalled();
  });

  it('goes to the results of a finished attempt', async () => {
    vi.mocked(getAttemptWithExam).mockResolvedValue(found('finished'));
    renderHook(() => useAttemptToTake('a1', 0));
    await settle();
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/exam/[id]/results', params: { id: 'a1' } });
  });

  it('says missing for an attempt deleted elsewhere', async () => {
    vi.mocked(getAttemptWithExam).mockResolvedValue(null);
    const hook = renderHook(() => useAttemptToTake('gone', 0));
    await settle();
    expect(hook.result).toEqual({ status: 'missing' });
  });

  it('says error when the read fails', async () => {
    vi.mocked(getAttemptWithExam).mockRejectedValue(new Error('disk'));
    const hook = renderHook(() => useAttemptToTake('a1', 0));
    await settle();
    expect(hook.result).toEqual({ status: 'error' });
  });

  it('reads nothing again while open when exams change (its own start and submit announce that)', async () => {
    vi.mocked(getAttemptWithExam).mockResolvedValue(found('in_progress'));
    const hook = renderHook(() => useAttemptToTake('a1', 0));
    await settle();
    vi.mocked(getAttemptWithExam).mockResolvedValue(found('finished'));
    announceExamsChanged();
    await settle();
    expect(getAttemptWithExam).toHaveBeenCalledTimes(1);
    expect(readAttemptContent).toHaveBeenCalledTimes(1);
    expect(router.replace).not.toHaveBeenCalled();
    expect(hook.result.status).toBe('ready');
  });

  it('sets nothing when Take closes while the attempt is being read', async () => {
    const pending = deferred<ReturnType<typeof found>>();
    vi.mocked(getAttemptWithExam).mockReturnValueOnce(pending.promise);
    const hook = renderHook(() => useAttemptToTake('a1', 0));
    hook.unmount();
    pending.resolve(found('in_progress'));
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('useResults (baseline before the query layer)', () => {
  it('shows an essay mark at once and reads nothing again, even though the mark announces that exams changed', async () => {
    vi.mocked(getAttemptWithExam).mockResolvedValue(found('finished'));
    const hook = renderHook(() => useResults('a1'));
    await settle();
    expect(hook.result.state.status).toBe('ready');
    hook.result.markEssay('aq1', true);
    announceExamsChanged();
    await settle();
    expect(markEssay).toHaveBeenCalledTimes(1);
    expect(getAttemptWithExam).toHaveBeenCalledTimes(1);
    expect(readAttemptContent).toHaveBeenCalledTimes(1);
    expect(hook.result.state).toMatchObject({ status: 'ready', answers: [{ attemptQuestionId: 'aq1', isCorrect: true }] });
    expect(hook.result.summary).toMatchObject({ score: 2, totalPoints: 2 });
  });

  it('two quick marks both stay on screen with no read in between', async () => {
    vi.mocked(getAttemptWithExam).mockResolvedValue(found('finished'));
    const hook = renderHook(() => useResults('a1'));
    await settle();
    hook.result.markEssay('aq1', true);
    announceExamsChanged();
    hook.result.markEssay('aq1', false);
    announceExamsChanged();
    await settle();
    expect(getAttemptWithExam).toHaveBeenCalledTimes(1);
    expect(hook.result.state).toMatchObject({ answers: [{ isCorrect: false }] });
  });

  it('sends an attempt that is not finished to Take', async () => {
    vi.mocked(getAttemptWithExam).mockResolvedValue(found('in_progress'));
    renderHook(() => useResults('a1'));
    await settle();
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/exam/[id]/take', params: { id: 'a1' } });
  });
});
