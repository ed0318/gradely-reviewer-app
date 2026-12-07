import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('../actions', () => ({ explainBackupError: (error: unknown) => `explained: ${(error as Error).message}` }));

const { renderHook, settle, deferred } = await import('@/testing/hookHarness');
const { Alert } = await import('@/testing/reactNativeStub');
const { useBackupBusy } = await import('../hooks/useBackupBusy');

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useBackupBusy', () => {
  it('runs one action at a time: a second tap before the screen redraws does nothing', async () => {
    const hook = renderHook(() => useBackupBusy());
    const first = deferred<void>();
    const firstWork = vi.fn(() => first.promise);
    const secondWork = vi.fn(async () => undefined);
    const run = hook.result.run;

    void run('backup', firstWork);
    void run('drive', secondWork);
    expect(firstWork).toHaveBeenCalledTimes(1);
    expect(secondWork).not.toHaveBeenCalled();
    expect(hook.result.busy).toBe('backup');

    first.resolve();
    await settle();
    expect(hook.result.busy).toBeNull();
  });

  it('accepts a new action once the last one has ended, also when it failed', async () => {
    const hook = renderHook(() => useBackupBusy());
    await hook.result.run('share', async () => {
      throw new Error('no sharing');
    });
    expect(Alert.alert).toHaveBeenCalledWith('Backup', 'explained: no sharing');
    const next = vi.fn(async () => undefined);
    await hook.result.run('import', next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(hook.result.busy).toBeNull();
  });

  it('sets nothing once the screen has closed', async () => {
    const hook = renderHook(() => useBackupBusy());
    const work = deferred<void>();
    void hook.result.run('restore', () => work.promise);
    hook.unmount();
    work.resolve();
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
