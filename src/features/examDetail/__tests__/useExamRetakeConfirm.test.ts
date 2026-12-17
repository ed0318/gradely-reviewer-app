import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
const held = vi.hoisted(() => ({ begin: vi.fn() }));
vi.mock('@/features/exams/hooks/useChargeFlow', () => ({
  useChargeFlow: () => ({ state: { kind: 'idle' }, isBusy: false, begin: held.begin, dismiss: vi.fn(), retry: vi.fn() }),
}));
vi.mock('@/features/exams/actions', () => ({ savePendingRetake: vi.fn(async () => null) }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { useExamRetake } = await import('../hooks/useExamRetake');

afterEach(() => cleanupHooks());
beforeEach(() => {
  held.begin.mockClear();
});

describe('Retake on the detail asks before it charges', () => {
  it('does not begin the charge until Yes, and the modal says how many items', () => {
    const hook = renderHook(() => useExamRetake({ attemptId: 'a1', itemCount: 12 }, vi.fn()));
    hook.result.retake();
    expect(held.begin).not.toHaveBeenCalled();
    expect(hook.result.confirmation.request).toEqual({ kind: 'retake', itemCount: 12 });
    hook.result.confirmation.confirm();
    expect(held.begin).toHaveBeenCalledTimes(1);
  });

  it('No leaves the exam and the points alone', () => {
    const hook = renderHook(() => useExamRetake({ attemptId: 'a1', itemCount: 12 }, vi.fn()));
    hook.result.retake();
    hook.result.confirmation.cancel();
    expect(held.begin).not.toHaveBeenCalled();
    expect(hook.result.confirmation.request).toBeNull();
  });
});
