import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { AccessibilityInfo } = await import('@/testing/reactNativeStub');
const { router } = await import('@/testing/expoRouterStub');
const { useShowAllGrades } = await import('../hooks/useShowAllGrades');

afterEach(() => {
  cleanupHooks();
  vi.clearAllMocks();
});

describe('Show all grades on a subject screen', () => {
  it('drops the grade from the route and tells a screen reader every grade is shown, as the picker does', () => {
    const { result } = renderHook(() => useShowAllGrades());
    result();
    expect(router.setParams).toHaveBeenCalledWith({ grade: undefined });
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledTimes(1);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Showing all grades');
  });
});
