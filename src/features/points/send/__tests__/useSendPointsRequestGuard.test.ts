import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/lib/ids', () => ({ createId: () => 'key-1' }));
vi.mock('@/api/auth', () => ({ fetchMe: vi.fn() }));
vi.mock('@/api/pointTransfers', () => ({ previewTransfer: vi.fn(), sendPoints: vi.fn() }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ sendableUnits: 400, applyServerBalance: vi.fn() }) }));
vi.mock('../../actions', () => ({ checkLowPoints: vi.fn() }));
vi.mock('../useSendableLoad', () => ({ useSendableLoad: () => ({ status: 'ready', retry: vi.fn() }) }));

const { renderHook, settle, deferred } = await import('@/testing/hookHarness');
const { previewTransfer } = await import('@/api/pointTransfers');
const { useSendPoints } = await import('../useSendPoints');

const preview = vi.mocked(previewTransfer);
type Preview = Awaited<ReturnType<typeof previewTransfer>>;

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Send points: a cancelled check does not release a newer one', () => {
  it('keeps a second check guarded when the first, cancelled one answers late', async () => {
    const first = deferred<Preview>();
    const second = deferred<Preview>();
    preview.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const hook = renderHook(() => useSendPoints());
    hook.result.changeEmail('teacher@example.com');
    hook.result.changePointsText('5');

    void hook.result.check();
    expect(preview).toHaveBeenCalledTimes(1);
    hook.result.cancelCheck();
    // A tap that still holds the form as it was (the screen has not redrawn since the new check began).
    const staleCheck = hook.result.check;
    void staleCheck();
    expect(preview).toHaveBeenCalledTimes(2);

    // The cancelled check's request ends now: the new one is still running, so a late tap must do nothing.
    first.reject(new Error('aborted'));
    await settle();
    void staleCheck();
    expect(preview).toHaveBeenCalledTimes(2);

    second.reject(new Error('aborted'));
    await settle();
  });
});
