import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
vi.mock('../actions', () => ({ removeExam: vi.fn(async () => true), savePendingRetake: vi.fn() }));
vi.mock('../hooks/useChargeFlow', () => ({ useChargeFlow: () => ({ state: { kind: 'idle' }, isBusy: false, begin: vi.fn(), dismiss: vi.fn(), retry: vi.fn() }) }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { router } = await import('@/testing/expoRouterStub');
const { removeExam } = await import('../actions');
const { AccessibilityInfo } = await import('react-native');
const { useResults } = await import('../hooks/useResults');

afterEach(() => cleanupHooks());
beforeEach(() => vi.clearAllMocks());

describe('Delete exam on Results (D8)', () => {
  it('closes the dialog, removes the exam, then clears the stack to the Exams tab so no detail of the deleted exam is left', async () => {
    const hook = renderHook(() => useResults('a2'));
    await settle();
    hook.result.setIsDeleteOpen(true);
    expect(hook.result.isDeleteOpen).toBe(true);
    await hook.result.deleteExam();
    expect(hook.result.isDeleteOpen).toBe(false);
    expect(removeExam).toHaveBeenCalledWith('e');
    expect(router.dismissTo).toHaveBeenCalledWith('/exams');
    expect(router.replace).not.toHaveBeenCalledWith('/(tabs)');
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Exam deleted');
    expect(hook.result.hasDeleteFailed).toBe(false);
  });

  it('leaves the screen only after the exam is removed, never before', async () => {
    const removal = deferred<boolean>();
    vi.mocked(removeExam).mockReturnValueOnce(removal.promise);
    const hook = renderHook(() => useResults('a2'));
    await settle();
    const deleting = hook.result.deleteExam();
    await settle();
    expect(router.dismissTo).not.toHaveBeenCalled();
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
    removal.resolve(true);
    await deleting;
    expect(router.dismissTo).toHaveBeenCalledTimes(1);
  });

  it('stays on Results with the failure note when the delete fails, and says nothing was deleted', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.mocked(removeExam).mockRejectedValueOnce(new Error('disk'));
    const hook = renderHook(() => useResults('a2'));
    await settle();
    hook.result.setIsDeleteOpen(true);
    await hook.result.deleteExam();
    await settle();
    expect(hook.result.hasDeleteFailed).toBe(true);
    expect(hook.result.isDeleteOpen).toBe(false);
    expect(router.dismissTo).not.toHaveBeenCalled();
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
    hook.result.setIsDeleteOpen(true);
    expect(hook.result.hasDeleteFailed).toBe(false);
  });

  it('only announces when Results has already closed by the time the delete finishes', async () => {
    const removal = deferred<boolean>();
    vi.mocked(removeExam).mockReturnValueOnce(removal.promise);
    const hook = renderHook(() => useResults('a2'));
    await settle();
    const deleting = hook.result.deleteExam();
    hook.unmount();
    removal.resolve(true);
    await deleting;
    expect(router.dismissTo).not.toHaveBeenCalled();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Exam deleted');
  });
});
