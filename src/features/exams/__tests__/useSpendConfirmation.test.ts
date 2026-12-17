import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { useSpendConfirmation } = await import('../hooks/useSpendConfirmation');

afterEach(() => cleanupHooks());

describe('useSpendConfirmation', () => {
  it('holds the charge until Yes, and shows what it is asking about', () => {
    const start = vi.fn();
    const hook = renderHook(() => useSpendConfirmation());
    hook.result.ask('create', 20, start);
    expect(start).not.toHaveBeenCalled();
    expect(hook.result.request).toEqual({ kind: 'create', itemCount: 20 });
    hook.result.confirm();
    expect(start).toHaveBeenCalledTimes(1);
    expect(hook.result.request).toBeNull();
  });

  it('No spends nothing: the charge never starts', () => {
    const start = vi.fn();
    const hook = renderHook(() => useSpendConfirmation());
    hook.result.ask('retake', 5, start);
    hook.result.cancel();
    expect(hook.result.request).toBeNull();
    hook.result.confirm();
    expect(start).not.toHaveBeenCalled();
  });

  it('charges once however fast Yes is tapped', () => {
    const start = vi.fn();
    const hook = renderHook(() => useSpendConfirmation());
    hook.result.ask('schedule', 8, start);
    const { confirm } = hook.result;
    confirm();
    confirm();
    expect(start).toHaveBeenCalledTimes(1);
  });
});
