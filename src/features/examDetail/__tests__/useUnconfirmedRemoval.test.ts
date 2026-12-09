import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
const confirm = vi.hoisted(() => ({ confirmDelete: vi.fn(), confirmModal: null }));
vi.mock('@/components/ConfirmDeleteModal', () => ({ useConfirmDelete: () => confirm }));
vi.mock('@/features/exams/actions', () => ({ removeUnconfirmedAttempt: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { removeUnconfirmedAttempt } = await import('@/features/exams/actions');
const { router } = await import('@/testing/expoRouterStub');
const { AccessibilityInfo } = await import('react-native');
const { useUnconfirmedRemoval } = await import('../hooks/useUnconfirmedRemoval');

const remove = vi.mocked(removeUnconfirmedAttempt);
const onReload = vi.fn();
const open = (removesExam = false) => renderHook(() => useUnconfirmedRemoval({ attemptId: 'a2', removesExam, onReload }));
const asked = () => confirm.confirmDelete.mock.calls.at(-1)?.[0] as { title: string; confirmLabel: string; confirmWord: string | null; cascadeItems: Array<{ label: string }>; onConfirm: () => void };

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(router.canGoBack).mockReturnValue(true);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  remove.mockResolvedValue(true);
});

describe('useUnconfirmedRemoval', () => {
  it('asks first, with nothing to type, and removes nothing yet', () => {
    open().result.askToRemove();
    expect(asked()).toMatchObject({ title: 'Remove this attempt?', confirmLabel: 'Remove', confirmWord: null });
    expect(remove).not.toHaveBeenCalled();
  });

  it('removes the attempt on confirm and reads the exam again when the exam stays', async () => {
    const hook = open(false);
    hook.result.askToRemove();
    asked().onConfirm();
    await settle();
    expect(remove).toHaveBeenCalledWith('a2');
    expect(onReload).toHaveBeenCalledTimes(1);
    expect(router.back).not.toHaveBeenCalled();
  });

  it('leaves the screen when the exam goes with its only attempt, and says so', async () => {
    const hook = open(true);
    hook.result.askToRemove();
    asked().onConfirm();
    await settle();
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Exam deleted');
    expect(onReload).not.toHaveBeenCalled();
  });

  it('says so and changes nothing when the remove fails, and a new ask clears it', async () => {
    remove.mockRejectedValueOnce(new Error('disk'));
    const hook = open();
    hook.result.askToRemove();
    asked().onConfirm();
    await settle();
    expect(hook.result.hasFailed).toBe(true);
    expect(onReload).not.toHaveBeenCalled();
    expect(router.back).not.toHaveBeenCalled();
    hook.result.askToRemove();
    expect(hook.result.hasFailed).toBe(false);
  });

  it('sets no state and moves nothing when the screen has gone before a failed remove ends', async () => {
    const held = deferred<boolean>();
    remove.mockReturnValueOnce(held.promise);
    const hook = open(true);
    hook.result.askToRemove();
    asked().onConfirm();
    hook.unmount();
    held.reject(new Error('disk'));
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
    expect(router.back).not.toHaveBeenCalled();
  });

  it('only says the exam went when the screen is gone before the remove ends', async () => {
    const held = deferred<boolean>();
    remove.mockReturnValueOnce(held.promise);
    const hook = open(true);
    hook.result.askToRemove();
    asked().onConfirm();
    hook.unmount();
    held.resolve(true);
    await settle();
    expect(router.back).not.toHaveBeenCalled();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Exam deleted');
  });
});
