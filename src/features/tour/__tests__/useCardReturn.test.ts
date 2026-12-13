import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TourState } from '../machine';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { resetFakeFileSystem } = await import('../../backup/__tests__/fakeFileSystem');
const store = await import('../store');
const { useCardReturn } = await import('../hooks/useCardReturn');
const { TOUR_STEPS } = await import('../steps');

/** The tour in its handle, put there by a tap on a final control of this step. */
function handleAfterFinalTap(stepIndex: number): void {
  store.dispatchTour({ type: 'startManual', step: stepIndex });
  store.dispatchTour({ type: 'showMe' });
  store.dispatchTour({ type: 'targetPressed' });
}

beforeEach(async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  resetFakeFileSystem();
  await store.forgetTourOnPhone();
});
afterEach(() => cleanupHooks());

function mountAt(initialPath: string, stepIndex: number) {
  let pathname = initialPath;
  const hook = renderHook(() => useCardReturn(store.getTour() as TourState, TOUR_STEPS[stepIndex], pathname));
  return {
    goTo(next: string) {
      pathname = next;
      hook.rerender();
    },
  };
}

describe('useCardReturn (D18)', () => {
  it('keeps the handle while the person stays on the screen they tapped on', () => {
    handleAfterFinalTap(1);
    const screen = mountAt('/topics', 1);
    screen.goTo('/topics');
    expect(store.getTour().mode).toBe('handle');
  });

  it('brings the card back on the step\'s tab after leaving, on the same step', () => {
    handleAfterFinalTap(4);
    const screen = mountAt('/exams', 4);
    screen.goTo('/exam/new');
    expect(store.getTour().mode).toBe('handle');
    screen.goTo('/exams');
    expect(store.getTour()).toMatchObject({ mode: 'card', step: 4 });
  });

  it('brings the card back on any tab, not only the step\'s own', () => {
    handleAfterFinalTap(8);
    const screen = mountAt('/settings', 8);
    screen.goTo('/settings/backup');
    screen.goTo('/progress');
    expect(store.getTour().mode).toBe('card');
  });

  it('leaves a handle the person put aside themselves alone', () => {
    store.dispatchTour({ type: 'startManual', step: 1 });
    store.dispatchTour({ type: 'minimize' });
    const screen = mountAt('/topics', 1);
    screen.goTo('/topic/t1');
    screen.goTo('/topics');
    expect(store.getTour().mode).toBe('handle');
  });
});
