import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/attempts', () => ({ findBestOtherFinishedAttempt: vi.fn(async () => null), findPreviousFinishedAttempt: vi.fn(async () => null) }));
vi.mock('@/db/repositories/exams', () => ({
  countExamAttempts: vi.fn(async () => 2),
  getAttemptWithExam: vi.fn(async () => ({
    attempt: { id: 'a2', examId: 'e', attemptNumber: 2, status: 'finished', elapsedSeconds: 5 },
    exam: { id: 'e', name: 'Drill' },
  })),
}));
vi.mock('../attemptActions', () => ({ markEssay: vi.fn(), readAttemptContent: vi.fn(async () => ({ questions: [{ id: 'q', attemptId: 'a2', position: 1, type: 'truefalse', question: 'Q', point: 1, answer: 'true', choices: null }], answers: [] })) }));
vi.mock('../actions', () => ({ savePendingRetake: vi.fn() }));
vi.mock('../hooks/useChargeFlow', () => ({ useChargeFlow: () => ({ state: { kind: 'idle' }, isBusy: false, begin: vi.fn(), dismiss: vi.fn(), retry: vi.fn() }) }));
vi.mock('@/features/exams/hooks/useSpendConfirmation', () => import('@/testing/spendConfirmationStub'));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { useResults } = await import('../hooks/useResults');

afterEach(() => cleanupHooks());

describe('Results has no delete (U-8)', () => {
  it('offers no delete members: deleting an exam lives in the exam detail menu, one screen up', async () => {
    const hook = renderHook(() => useResults('a2'));
    await settle();
    const members = Object.keys(hook.result);
    expect(members).not.toContain('deleteExam');
    expect(members).not.toContain('isDeleteOpen');
    expect(members).not.toContain('setIsDeleteOpen');
    expect(members).not.toContain('hasDeleteFailed');
    expect(members).toContain('retake');
  });
});
