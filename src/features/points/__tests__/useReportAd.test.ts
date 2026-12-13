import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
const linking = vi.hoisted(() => ({ openURL: vi.fn() }));
vi.mock('react-native', async () => ({ ...(await import('@/testing/reactNativeStub')), Linking: linking }));

const { renderHook, settle, cleanupHooks, deferred } = await import('@/testing/hookHarness');
const { useReportAd } = await import('../ads/hooks/useReportAd');

afterEach(() => cleanupHooks());

describe('useReportAd', () => {
  it('opens the mail draft and stays quiet when it opens', async () => {
    linking.openURL.mockResolvedValue(undefined);
    const hook = renderHook(() => useReportAd());
    await hook.result.report();
    expect(linking.openURL).toHaveBeenCalledWith(expect.stringContaining('mailto:support@gradely.ph'));
    expect(hook.result.hasNoMailApp).toBe(false);
  });

  it('says so when no mail app opens', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    linking.openURL.mockRejectedValue(new Error('no app'));
    const hook = renderHook(() => useReportAd());
    await hook.result.report();
    expect(hook.result.hasNoMailApp).toBe(true);
  });

  it('sets nothing when the screen closed before the answer came', async () => {
    const answer = deferred<void>();
    linking.openURL.mockReturnValue(answer.promise);
    const hook = renderHook(() => useReportAd());
    const pending = hook.result.report();
    hook.unmount();
    answer.resolve();
    await pending;
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
