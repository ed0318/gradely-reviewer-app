import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** The note for an attempt whose charge was never confirmed: its words, its Remove, and the failure line. The remove hook is real; the database action is a stand-in. */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Note', () => import('@/testing/componentStubs'));
vi.mock('@/components/AnnouncedNote', () => import('@/testing/componentStubs'));
const confirm = vi.hoisted(() => ({ confirmDelete: vi.fn(), confirmModal: null }));
vi.mock('@/components/ConfirmDeleteModal', () => ({ useConfirmDelete: () => confirm }));
vi.mock('@/features/exams/actions', () => ({ removeUnconfirmedAttempt: vi.fn() }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { removeUnconfirmedAttempt } = await import('@/features/exams/actions');
const { ExamUnconfirmedCard } = await import('../components/ExamUnconfirmedCard');

type Props = Record<string, unknown>;
const onReload = vi.fn();
const draw = (removesExam = false) => renderHook(() => callComponent(ExamUnconfirmedCard, { attempt: { attemptId: 'a2', removesExam }, onReload }));
const noteOf = (tree: unknown) => allNamed(tree, 'Note')[0].props as Props;
const removeAction = (tree: unknown) => (noteOf(tree).actions as Array<{ label: string; accessibilityLabel: string; onPress: () => void }>)[0];

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.mocked(removeUnconfirmedAttempt).mockResolvedValue(true);
});

describe('ExamUnconfirmedCard', () => {
  it('says the charge was not confirmed and to check the points history, in a warn note', () => {
    const tree = draw().result;
    expect(textsIn(tree)).toContain('NOT CONFIRMED');
    expect(noteOf(tree)).toMatchObject({ tone: 'warn', text: 'Charge not confirmed. Check your points history before you make it again.' });
  });

  it('offers Remove, which asks first and removes nothing yet', () => {
    const tree = draw().result;
    expect(removeAction(tree)).toMatchObject({ label: 'Remove', accessibilityLabel: 'Remove this attempt' });
    removeAction(tree).onPress();
    expect(confirm.confirmDelete).toHaveBeenCalledWith(expect.objectContaining({ title: 'Remove this attempt?', confirmLabel: 'Remove' }));
    expect(removeUnconfirmedAttempt).not.toHaveBeenCalled();
  });

  it('removes this attempt on confirm and reads the exam again', async () => {
    const hook = draw();
    removeAction(hook.result).onPress();
    (confirm.confirmDelete.mock.calls.at(-1)?.[0] as { onConfirm: () => void }).onConfirm();
    await settle();
    expect(removeUnconfirmedAttempt).toHaveBeenCalledWith('a2');
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('says so under the note when the remove fails', async () => {
    vi.mocked(removeUnconfirmedAttempt).mockRejectedValueOnce(new Error('disk'));
    const hook = draw();
    removeAction(hook.result).onPress();
    (confirm.confirmDelete.mock.calls.at(-1)?.[0] as { onConfirm: () => void }).onConfirm();
    await settle();
    expect(allNamed(hook.result, 'AnnouncedNote')[0].props.text).toBe('Could not remove it. Nothing was removed. Try again.');
  });
});
