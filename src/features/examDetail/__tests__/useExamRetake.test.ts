import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
const charge = vi.hoisted(() => ({ onReady: null as null | ((attemptId: string) => void), begin: vi.fn(), dismiss: vi.fn(), isBusy: false }));
vi.mock('@/features/exams/hooks/useChargeFlow', () => ({
  useChargeFlow: (onReady: (attemptId: string) => void) => {
    charge.onReady = onReady;
    return { state: { kind: 'idle' }, isBusy: charge.isBusy, begin: charge.begin, dismiss: charge.dismiss, retry: vi.fn() };
  },
}));
vi.mock('@/features/exams/actions', () => ({ savePendingRetake: vi.fn(async () => null) }));
vi.mock('@/features/exams/hooks/useSpendConfirmation', () => import('@/testing/spendConfirmationStub'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { savePendingRetake } = await import('@/features/exams/actions');
const { router } = await import('@/testing/expoRouterStub');
const { useExamRetake } = await import('../hooks/useExamRetake');

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  charge.isBusy = false;
});

describe('useExamRetake', () => {
  it('retakes the whole exam, shuffled, from the source attempt (attempt 1) through the charge flow', async () => {
    const hook = renderHook(() => useExamRetake({ attemptId: 'a1', itemCount: 10 }, vi.fn()));
    hook.result.retake();
    expect(charge.begin).toHaveBeenCalledTimes(1);
    await charge.begin.mock.calls[0][0]();
    expect(savePendingRetake).toHaveBeenCalledWith({ sourceAttemptId: 'a1', mode: 'shuffled' });
  });

  it('does nothing without a source attempt', () => {
    renderHook(() => useExamRetake(null, vi.fn())).result.retake();
    expect(charge.begin).not.toHaveBeenCalled();
  });

  it('pushes the take screen over the detail when the charge is through', () => {
    renderHook(() => useExamRetake({ attemptId: 'a1', itemCount: 10 }, vi.fn()));
    charge.onReady?.('new-attempt');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/exam/[id]/take', params: { id: 'new-attempt' } });
  });

  it('reads the exam again however the sheets are dismissed, so a kept-for-later retake shows as waiting', () => {
    const reload = vi.fn();
    const hook = renderHook(() => useExamRetake({ attemptId: 'a1', itemCount: 10 }, reload));
    hook.result.sheetsFlow.dismiss();
    expect(charge.dismiss).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledTimes(1);
    hook.result.dismissAndReload();
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('passes on that a charge is running', () => {
    charge.isBusy = true;
    expect(renderHook(() => useExamRetake({ attemptId: 'a1', itemCount: 10 }, vi.fn())).result.isBusy).toBe(true);
  });
});
