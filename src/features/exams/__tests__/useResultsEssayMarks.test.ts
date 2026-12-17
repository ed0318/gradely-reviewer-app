import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttemptAnswer, AttemptQuestion } from '@/db/records';
import { buildAttempt, buildExam } from '@/db/testing/fixtures';

/** Essay marks on Results: each score is worked out from the answers the screen holds after the earlier marks, not those of the tap's render. */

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

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const exams = await import('@/db/repositories/exams');
const attemptActions = await import('../attemptActions');
const { useResults } = await import('../hooks/useResults');

const essay = (id: string): AttemptQuestion => ({ id, attemptId: 'a1', position: 1, type: 'essay', question: 'Explain', point: 2, answer: null, choices: null });
const answer = (questionId: string): AttemptAnswer => ({ id: `ans-${questionId}`, attemptQuestionId: questionId, givenAnswer: 'Because', isCorrect: null, isFlagged: false });

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.mocked(exams.getAttemptWithExam).mockResolvedValue({ exam: buildExam({ id: 'e1' }), attempt: buildAttempt({ id: 'a1', examId: 'e1', status: 'finished' }) });
  vi.mocked(attemptActions.readAttemptContent).mockResolvedValue({ questions: [essay('q1'), essay('q2')], answers: [answer('q1'), answer('q2')] });
  vi.mocked(attemptActions.markEssay).mockResolvedValue({ score: 0, totalPoints: 4, pendingCount: 0 });
});

describe('useResults essay marks', () => {
  it('two marks in one render: the second is scored with the first counted, on screen and in what is saved', async () => {
    const hook = renderHook(() => useResults('a1'));
    await settle();
    const mark = hook.result.markEssay;
    mark('q1', true);
    mark('q2', true);
    await settle();
    expect(hook.result.summary).toMatchObject({ score: 4, totalPoints: 4 });
    const [, , savedAnswers] = vi.mocked(attemptActions.markEssay).mock.calls[1];
    expect(savedAnswers.map((item) => item.isCorrect)).toEqual([true, true]);
  });

  it('a single mark saves with its own answer marked', async () => {
    const hook = renderHook(() => useResults('a1'));
    await settle();
    hook.result.markEssay('q1', false);
    await settle();
    const [attemptId, , savedAnswers, questionId, isCorrect] = vi.mocked(attemptActions.markEssay).mock.calls[0];
    expect([attemptId, questionId, isCorrect]).toEqual(['a1', 'q1', false]);
    expect(savedAnswers.map((item) => item.isCorrect)).toEqual([false, null]);
  });
});
