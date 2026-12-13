import { describe, expect, it, vi } from 'vitest';

/** W4: on Results, Done is the way back, so while the tour points at Back it is the control to light. */

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/seasons', () => ({ ACTIVE_THEME: 'classic' }));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/season/SeasonHeaderBlock', () => ({ SeasonHeaderBlock: Object.assign(() => null, { displayName: 'SeasonHeaderBlock' }) }));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));

const { allNamed, callComponent } = await import('@/testing/elementTree');
const { router } = await import('@/testing/expoRouterStub');
const { ResultsHeader } = await import('../components/ResultsHeader');

describe('ResultsHeader Done', () => {
  const tree = callComponent(ResultsHeader, { attemptNumber: 1, examName: 'Quiz', score: 4, totalPoints: 5, elapsedSeconds: 61, changeText: null, remark: null });

  it('is wrapped as the tour target nav.back, around the Done button only', () => {
    const target = allNamed(tree, 'TourTarget');
    expect(target).toHaveLength(1);
    expect(target[0].props.id).toBe('nav.back');
    expect(allNamed(target[0], 'Pressable')).toHaveLength(1);
    expect(allNamed(target[0], 'Pressable')[0].props.accessibilityLabel).toBe('Done');
  });

  it('has no delete control: deleting the exam lives in the exam detail menu, one screen up', () => {
    expect(allNamed(tree, 'Pressable')).toHaveLength(1);
    expect(JSON.stringify(tree, (key, value) => (key === 'type' ? undefined : value))).not.toMatch(/Delete this exam/);
  });

  it('still goes back when tapped', () => {
    (allNamed(tree, 'Pressable')[0].props.onPress as () => void)();
    expect(router.back).toHaveBeenCalled();
  });
});
