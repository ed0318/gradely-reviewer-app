import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-clipboard', () => ({ setStringAsync: vi.fn(async () => true), getStringAsync: vi.fn() }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { AccessibilityInfo, Platform, Share } = await import('@/testing/reactNativeStub');
const Clipboard = await import('expo-clipboard');
const { describeUserIdShareMessage, usePublicIdActions, USER_ID_COPIED_NOTE } = await import('../hooks/usePublicIdActions');

afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
  Platform.OS = 'android';
});
beforeEach(() => vi.clearAllMocks());

describe('Copy and Share for the User ID (AC6)', () => {
  it('Copy puts exactly the 7 characters on the clipboard, shows "User ID copied", then hides it', async () => {
    vi.useFakeTimers();
    const hook = renderHook(() => usePublicIdActions('aB3xK9q'));
    hook.result.copy();
    await vi.advanceTimersByTimeAsync(0);
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('aB3xK9q');
    expect(hook.result.isCopiedShown).toBe(true);
    expect(USER_ID_COPIED_NOTE).toBe('User ID copied');
    await vi.advanceTimersByTimeAsync(2_600);
    expect(hook.result.isCopiedShown).toBe(false);
  });

  it('says "User ID copied" aloud on iOS, which does not read live regions', async () => {
    Platform.OS = 'ios';
    const hook = renderHook(() => usePublicIdActions('aB3xK9q'));
    hook.result.copy();
    await settle();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('User ID copied');
  });

  it('Share opens the system sheet with the final message, which holds the ID', async () => {
    const hook = renderHook(() => usePublicIdActions('aB3xK9q'));
    hook.result.share();
    await settle();
    expect(Share.share).toHaveBeenCalledWith({ message: 'My Gradely Reviewer User ID is aB3xK9q. Type it exactly, because capital and small letters count.', title: 'My User ID' });
    expect(describeUserIdShareMessage('aB3xK9q')).toContain('aB3xK9q');
  });

  it('does nothing without an ID', async () => {
    const hook = renderHook(() => usePublicIdActions(null));
    hook.result.copy();
    hook.result.share();
    await settle();
    expect(Clipboard.setStringAsync).not.toHaveBeenCalled();
    expect(Share.share).not.toHaveBeenCalled();
  });

  it('a copy that finishes after the screen is gone sets no state and leaves no timer', async () => {
    const copied = vi.mocked(Clipboard.setStringAsync);
    let release: (value: boolean) => void = () => undefined;
    copied.mockImplementationOnce(() => new Promise<boolean>((resolve) => (release = resolve)));
    const hook = renderHook(() => usePublicIdActions('aB3xK9q'));
    hook.result.copy();
    hook.unmount();
    release(true);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
