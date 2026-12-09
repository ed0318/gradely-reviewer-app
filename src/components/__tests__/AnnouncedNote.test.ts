import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('../InfoNote', () => import('@/testing/componentStubs'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { AccessibilityInfo, Platform } = await import('@/testing/reactNativeStub');
const { allNamed } = await import('@/testing/elementTree');
const { AnnouncedNote } = await import('../AnnouncedNote');

afterEach(() => {
  cleanupHooks();
  Platform.OS = 'android';
});
beforeEach(() => vi.clearAllMocks());

describe('AnnouncedNote', () => {
  it('reads the note aloud when it appears on iOS, where a live region is not read', () => {
    Platform.OS = 'ios';
    const hook = renderHook(() => AnnouncedNote({ text: 'Still no connection.', icon: 'wifi' }));
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Still no connection.');
    expect(allNamed(hook.result, 'InfoNote')[0].props).toMatchObject({ tone: 'danger', text: 'Still no connection.' });
  });

  it('says it once, not on every render, and again when the words change', () => {
    Platform.OS = 'ios';
    let text = 'Still no connection.';
    const hook = renderHook(() => AnnouncedNote({ text, icon: 'wifi' }));
    hook.rerender();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledTimes(1);
    text = 'Something went wrong.';
    hook.rerender();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledTimes(2);
  });

  it('leaves Android to its live region', () => {
    renderHook(() => AnnouncedNote({ text: 'Still no connection.', icon: 'wifi' }));
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
  });
});
