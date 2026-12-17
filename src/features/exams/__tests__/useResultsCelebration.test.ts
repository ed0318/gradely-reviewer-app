import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { AccessibilityInfo } = await import('react-native');
const { CHECKING_MS, useResultsCelebration } = await import('../hooks/useResultsCelebration');

const summary = (score: number, totalPoints: number, pendingCount = 0) => ({ score, totalPoints, pendingCount });

/** Opens Results from Submit and lets the 3 s checking moment pass, so the reveal is judged. */
function renderRevealed(read: () => ReturnType<typeof summary> | null) {
  const hook = renderHook(() => useResultsCelebration(true, read()));
  vi.advanceTimersByTime(CHECKING_MS);
  return hook;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(AccessibilityInfo.announceForAccessibility).mockClear();
});
afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
});

describe('Results opened straight from Submit', () => {
  it('shows "Checking your answers" for 3 seconds, then reveals', () => {
    const hook = renderHook(() => useResultsCelebration(true, summary(15, 20)));
    expect(hook.result.isChecking).toBe(true);
    vi.advanceTimersByTime(CHECKING_MS - 200);
    expect(hook.result.isChecking).toBe(true);
    vi.advanceTimersByTime(400);
    expect(hook.result.isChecking).toBe(false);
  });

  it('clears the timer when the screen goes first, and sets nothing after', () => {
    const hook = renderHook(() => useResultsCelebration(true, summary(15, 20)));
    hook.unmount();
    vi.advanceTimersByTime(CHECKING_MS * 2);
    expect(hook.setsAfterUnmount).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('passes at 15 of 20 (75%) with confetti and announces it; 14 of 20 gets nothing', () => {
    const passed = renderRevealed(() => summary(15, 20));
    expect(passed.result.isConfettiShown).toBe(true);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('You passed');
    vi.mocked(AccessibilityInfo.announceForAccessibility).mockClear();
    const failed = renderRevealed(() => summary(14, 20));
    expect(failed.result.isConfettiShown).toBe(false);
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
  });

  it('judges against the built-in 75% mark: 3 of 4 passes, 29 of 40 does not', () => {
    expect(renderRevealed(() => summary(3, 4)).result.isConfettiShown).toBe(true);
    expect(renderRevealed(() => summary(29, 40)).result.isConfettiShown).toBe(false);
  });

  it('shows no confetti before the checking moment is over, even on a pass', () => {
    const hook = renderHook(() => useResultsCelebration(true, summary(20, 20)));
    expect(hook.result.isConfettiShown).toBe(false);
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
  });

  it('never passes a 0-point total, or a score with essays still unmarked', () => {
    expect(renderRevealed(() => summary(0, 0)).result.isConfettiShown).toBe(false);
    expect(renderRevealed(() => summary(20, 20, 2)).result.isConfettiShown).toBe(false);
  });

  it('judges once: marking essays later fires nothing, and a lower score later does not take it back', () => {
    let current = summary(10, 20, 2);
    const hook = renderRevealed(() => current);
    expect(hook.result.isConfettiShown).toBe(false);
    current = summary(20, 20, 0);
    hook.rerender();
    expect(hook.result.isConfettiShown).toBe(false);
  });

  it('waits for the results before judging', () => {
    let current: ReturnType<typeof summary> | null = null;
    const hook = renderRevealed(() => current);
    expect(hook.result.isConfettiShown).toBe(false);
    current = summary(18, 20);
    hook.rerender();
    expect(hook.result.isConfettiShown).toBe(true);
  });
});

describe('Results opened from history', () => {
  it('has no wait and no confetti', () => {
    const hook = renderHook(() => useResultsCelebration(false, summary(20, 20)));
    expect(hook.result).toEqual({ isChecking: false, isConfettiShown: false });
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
  });
});
