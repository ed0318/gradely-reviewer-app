import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { useIsExamClockRunning } = await import('../hooks/useIsExamClockRunning');

const saveProgress = vi.fn();

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanupHooks());

describe('useIsExamClockRunning: the clock stops while another screen is over the exam', () => {
  it('runs while the exam is in front, and saves nothing', () => {
    const hook = renderHook(() => useIsExamClockRunning(false, saveProgress));
    expect(hook.result).toBe(true);
    expect(saveProgress).not.toHaveBeenCalled();
  });

  it('stops and saves the time once when another screen is pushed over the exam, then restarts once on return without a second save', () => {
    const hook = renderHook(() => useIsExamClockRunning(false, saveProgress));
    hook.blur();
    expect(hook.result).toBe(false);
    expect(saveProgress).toHaveBeenCalledTimes(1);
    hook.rerender();
    expect(saveProgress).toHaveBeenCalledTimes(1);
    hook.focus();
    expect(hook.result).toBe(true);
    expect(saveProgress).toHaveBeenCalledTimes(1);
  });

  it('stays stopped while a dialog holds it, even in front, and does not save for the dialog', () => {
    const hook = renderHook(() => useIsExamClockRunning(true, saveProgress));
    expect(hook.result).toBe(false);
    expect(saveProgress).not.toHaveBeenCalled();
  });

  it('stays stopped on return while a dialog holds it', () => {
    const hook = renderHook(() => useIsExamClockRunning(true, saveProgress));
    hook.blur();
    hook.focus();
    expect(hook.result).toBe(false);
  });
});
