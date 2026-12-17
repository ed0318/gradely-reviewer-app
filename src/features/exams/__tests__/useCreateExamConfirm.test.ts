import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExamTopic } from '../hooks/useExamTopic';

/**
 * QA (T-A8): "Ask before using points" on Create & start and Schedule exam, through the real form and the
 * real confirmation hook. Only the charge flow (`begin`) and the save are stand-ins, so a charge that
 * starts without a Yes shows up as a `begin` call. The form is real, so the 100-question cap is checked on
 * the same path a student takes.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const held = vi.hoisted(() => ({ begin: vi.fn(async (_save: () => Promise<unknown>) => undefined) }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ balanceUnits: 500 }) }));
vi.mock('../hooks/useChargeFlow', () => ({ useChargeFlow: () => ({ state: { kind: 'idle' }, isBusy: false, begin: held.begin, dismiss: vi.fn(), retry: vi.fn() }) }));
vi.mock('../hooks/useExamTopic', () => ({ useExamTopic: () => ({ state: { status: 'loading' }, retry: vi.fn(), choose: vi.fn() }) }));
vi.mock('../hooks/useReminderPermission', () => ({ useReminderPermission: () => ({ permission: null, ask: vi.fn() }) }));
vi.mock('../actions', () => ({ savePendingExam: vi.fn(async () => null) }));
vi.mock('@/devLog/actionLog', () => ({ logAction: vi.fn() }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { savePendingExam } = await import('../actions');
const { logAction } = await import('@/devLog/actionLog');
const { useCreateExam } = await import('../hooks/useCreateExam');

const topicOf = (questionCount: number): ExamTopic => ({ id: 'topic-1', title: 'Biology', questionCount, examCount: 0, templateId: null });

function screenFor(questionCount: number, isScheduled = false) {
  const hook = renderHook(() => useCreateExam('topic-1'));
  hook.result.form.applyTopic(topicOf(questionCount));
  hook.result.form.setName('Cells');
  if (isScheduled) hook.result.form.setIsScheduled(true);
  return hook;
}

beforeEach(() => {
  held.begin.mockClear();
  vi.mocked(savePendingExam).mockClear();
  vi.mocked(logAction).mockClear();
});
afterEach(() => cleanupHooks());

describe('Create & start asks before it charges', () => {
  it('shows the create question with the item count, and does not begin the charge yet', () => {
    const hook = screenFor(20);
    hook.result.submit();
    expect(hook.result.confirmation.request).toEqual({ kind: 'create', itemCount: 20 });
    expect(held.begin).not.toHaveBeenCalled();
    expect(savePendingExam).not.toHaveBeenCalled();
  });

  it('No spends nothing: no charge, no saved exam, and a later stray Yes does nothing', () => {
    const hook = screenFor(20);
    hook.result.submit();
    hook.result.confirmation.cancel();
    hook.result.confirmation.confirm();
    expect(hook.result.confirmation.request).toBeNull();
    expect(held.begin).not.toHaveBeenCalled();
    expect(savePendingExam).not.toHaveBeenCalled();
  });

  it('Yes begins the existing charge flow once, with the plan that was asked about', async () => {
    const hook = screenFor(20);
    hook.result.submit();
    const { confirm } = hook.result.confirmation;
    confirm();
    confirm();
    expect(held.begin).toHaveBeenCalledTimes(1);
    await held.begin.mock.calls[0][0]();
    expect(savePendingExam).toHaveBeenCalledWith(expect.objectContaining({ topicId: 'topic-1', itemCount: 20, schedule: null }));
    expect(logAction).toHaveBeenCalledWith('Exam › Confirm charge', { itemCount: 20 });
  });

  it('a LET template topic asks and charges like any exam: 20 of its 60 questions, begin only after Yes', async () => {
    const hook = renderHook(() => useCreateExam('topic-1'));
    hook.result.form.applyTopic({ id: 'topic-1', title: 'LET', questionCount: 60, examCount: 0, templateId: 'bd-let-general-education' });
    hook.result.form.setName('LET drill');
    hook.result.submit();
    expect(hook.result.confirmation.request).toEqual({ kind: 'create', itemCount: 20 });
    expect(held.begin).not.toHaveBeenCalled();
    hook.result.confirmation.confirm();
    expect(held.begin).toHaveBeenCalledTimes(1);
    await held.begin.mock.calls[0][0]();
    expect(savePendingExam).toHaveBeenCalledWith(expect.objectContaining({ topicId: 'topic-1', itemCount: 20 }));
  });

  it('asks about 100 items (25 points) for a topic of 140 questions: the cap holds through the confirm', async () => {
    const hook = screenFor(140);
    expect(hook.result.form.itemCount).toBe(100);
    expect(hook.result.form.costUnits).toBe(100);
    hook.result.submit();
    expect(hook.result.confirmation.request).toEqual({ kind: 'create', itemCount: 100 });
    hook.result.confirmation.confirm();
    await held.begin.mock.calls[0][0]();
    expect(savePendingExam).toHaveBeenCalledWith(expect.objectContaining({ itemCount: 100 }));
  });

  it('asks nothing and charges nothing while the form has a problem', () => {
    const hook = renderHook(() => useCreateExam('topic-1'));
    hook.result.form.applyTopic(topicOf(0));
    hook.result.submit();
    expect(hook.result.confirmation.request).toBeNull();
    expect(held.begin).not.toHaveBeenCalled();
    expect(hook.result.visibleProblem).not.toBeNull();
  });
});

describe('Schedule exam asks before it charges', () => {
  it('asks the schedule question, and only Yes begins the charge for the scheduled plan', async () => {
    const hook = screenFor(30, true);
    hook.result.submit();
    expect(hook.result.confirmation.request).toEqual({ kind: 'schedule', itemCount: 30 });
    expect(held.begin).not.toHaveBeenCalled();
    hook.result.confirmation.confirm();
    expect(held.begin).toHaveBeenCalledTimes(1);
    await held.begin.mock.calls[0][0]();
    expect(savePendingExam).toHaveBeenCalledWith(expect.objectContaining({ itemCount: 30, schedule: expect.objectContaining({ scheduledAt: expect.any(Number) }) }));
  });

  it('No on a schedule spends nothing', () => {
    const hook = screenFor(30, true);
    hook.result.submit();
    hook.result.confirmation.cancel();
    expect(held.begin).not.toHaveBeenCalled();
  });
});
