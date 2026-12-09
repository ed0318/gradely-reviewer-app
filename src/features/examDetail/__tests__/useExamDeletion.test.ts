import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
const confirm = vi.hoisted(() => ({ confirmDelete: vi.fn(), confirmModal: null }));
vi.mock('@/components/ConfirmDeleteModal', () => ({ useConfirmDelete: () => confirm }));
vi.mock('@/features/exams/actions', () => ({ removeExam: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { removeExam } = await import('@/features/exams/actions');
const { router } = await import('@/testing/expoRouterStub');
const { AccessibilityInfo } = await import('react-native');
const { useExamDeletion } = await import('../hooks/useExamDeletion');

const remove = vi.mocked(removeExam);
const open = (attemptCount = 3) => renderHook(() => useExamDeletion({ examId: 'e', examName: 'Drill', attemptCount }));
/** What the confirmation was asked with, and the tap on its confirm button. */
const asked = () => confirm.confirmDelete.mock.calls.at(-1)?.[0] as { title: string; confirmLabel: string; cascadeItems: Array<{ label: string }>; onConfirm: () => void };

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(router.canGoBack).mockReturnValue(true);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  remove.mockResolvedValue(true);
});

describe('useExamDeletion', () => {
  it('asks first, with the exam named and what goes with it, and deletes nothing yet', () => {
    const hook = open(3);
    hook.result.askToDelete();
    expect(asked()).toMatchObject({ title: 'Delete “Drill”?', confirmLabel: 'Delete exam' });
    expect(asked().cascadeItems[0].label).toBe('All 3 attempts and their scores');
    expect(remove).not.toHaveBeenCalled();
  });

  it('deletes the exam on confirm, then returns to the screen below and says so', async () => {
    const hook = open();
    hook.result.askToDelete();
    asked().onConfirm();
    await settle();
    expect(remove).toHaveBeenCalledWith('e');
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Exam deleted');
    expect(hook.result.hasFailed).toBe(false);
  });

  it('says so and stays put when the delete fails, and a new ask clears it', async () => {
    remove.mockRejectedValueOnce(new Error('disk'));
    const hook = open();
    hook.result.askToDelete();
    asked().onConfirm();
    await settle();
    expect(hook.result.hasFailed).toBe(true);
    expect(router.back).not.toHaveBeenCalled();
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
    hook.result.askToDelete();
    expect(hook.result.hasFailed).toBe(false);
  });

  it('sets no state when the screen has gone before a failed delete ends', async () => {
    const held = deferred<boolean>();
    remove.mockReturnValueOnce(held.promise);
    const hook = open();
    hook.result.askToDelete();
    asked().onConfirm();
    hook.unmount();
    held.reject(new Error('disk'));
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
