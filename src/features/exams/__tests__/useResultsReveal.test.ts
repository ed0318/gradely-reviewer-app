import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { useResultsReveal, RESULTS_REVEAL_STEP } = await import('../hooks/useResultsReveal');

const numbers = (count: number) => Array.from({ length: count }, (_, index) => index + 1);
type Reveal = ReturnType<typeof useResultsReveal<number>>;

afterEach(() => cleanupHooks());

describe('useResultsReveal', () => {
  it('shows the first ten, then ten more each time the end is reached, and stops at the last', () => {
    const items = numbers(25);
    const hook = renderHook(() => useResultsReveal(items, 'review'));
    expect((hook.result as Reveal).visibleItems).toEqual(numbers(RESULTS_REVEAL_STEP));
    (hook.result as Reveal).revealMore();
    expect((hook.result as Reveal).visibleItems).toHaveLength(20);
    (hook.result as Reveal).revealMore();
    expect((hook.result as Reveal).visibleItems).toEqual(items);
    (hook.result as Reveal).revealMore();
    expect((hook.result as Reveal).visibleItems).toEqual(items);
  });

  it('shows a short list whole and reveals nothing', () => {
    const items = numbers(7);
    const hook = renderHook(() => useResultsReveal(items, 'review'));
    expect((hook.result as Reveal).visibleItems).toEqual(items);
    (hook.result as Reveal).revealMore();
    expect((hook.result as Reveal).visibleItems).toEqual(items);
  });

  it('starts again at ten when the list switches (the set key changes)', () => {
    const items = numbers(40);
    let key = 'review';
    const hook = renderHook(() => useResultsReveal(items, key));
    (hook.result as Reveal).revealMore();
    (hook.result as Reveal).revealMore();
    expect((hook.result as Reveal).visibleItems).toHaveLength(30);
    key = 'all';
    hook.rerender();
    expect((hook.result as Reveal).visibleItems).toHaveLength(10);
    (hook.result as Reveal).revealMore();
    expect((hook.result as Reveal).visibleItems).toHaveLength(20);
  });

  it('starts again at ten when switched away and straight back (all → review → all)', () => {
    const items = numbers(40);
    let key = 'all';
    const hook = renderHook(() => useResultsReveal(items, key));
    (hook.result as Reveal).revealMore();
    expect((hook.result as Reveal).visibleItems).toHaveLength(20);
    key = 'review';
    hook.rerender();
    key = 'all';
    hook.rerender();
    expect((hook.result as Reveal).visibleItems).toHaveLength(10);
  });

  it('keeps what is shown when the list changes in place, and shows less only when the list is shorter', () => {
    let items = numbers(30);
    const hook = renderHook(() => useResultsReveal(items, 'review'));
    (hook.result as Reveal).revealMore();
    expect((hook.result as Reveal).visibleItems).toHaveLength(20);
    items = numbers(30).map((value) => value + 100);
    hook.rerender();
    expect((hook.result as Reveal).visibleItems).toHaveLength(20);
    items = numbers(14);
    hook.rerender();
    expect((hook.result as Reveal).visibleItems).toEqual(items);
  });

  it('is empty for an empty list', () => {
    const hook = renderHook(() => useResultsReveal<number>([], 'review'));
    expect((hook.result as Reveal).visibleItems).toEqual([]);
  });
});
