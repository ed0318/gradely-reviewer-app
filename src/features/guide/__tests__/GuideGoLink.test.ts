import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));

const { router } = await import('expo-router');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { GuideGoLink } = await import('../GuideGoLink');

describe('a guide go link', () => {
  beforeEach(() => vi.clearAllMocks());

  it('is a link, labelled by its own words, and only navigates to its route', () => {
    const tree = callComponent(GuideGoLink, { label: 'Open Buy points', href: '/points/buy' });
    const link = allNamed(tree, 'Pressable')[0];
    expect(link.props.accessibilityRole).toBe('link');
    expect(textsIn(tree)).toEqual(['Open Buy points']);
    (link.props.onPress as () => void)();
    expect(router.navigate).toHaveBeenCalledWith('/points/buy');
    expect(router.push).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('is at least 44 pt tall', () => {
    const link = allNamed(callComponent(GuideGoLink, { label: 'Go to Home', href: '/(tabs)' }), 'Pressable')[0];
    const style = (link.props.style as (state: { pressed: boolean }) => unknown[])({ pressed: false })[0] as { minHeight: number };
    expect(style.minHeight).toBeGreaterThanOrEqual(44);
  });
});
