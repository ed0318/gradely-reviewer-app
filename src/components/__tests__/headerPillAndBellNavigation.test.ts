import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * QA (Addendum A2, A5; AC1): the points pill and the bell in a tab's header open their pushed screens, never a
 * second copy. The pill is the tour's `header.points` target.
 */

const nav = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', async () => ({ ...(await import('@/testing/expoRouterStub')), usePathname: () => nav.pathname }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('../Icon', () => import('@/testing/componentStubs'));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ balanceUnits: 50 }) }));
vi.mock('@/features/notices/hooks', () => ({ useNewNoticeCountQuery: () => ({ data: 2 }) }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent } = await import('@/testing/elementTree');
const { router } = await import('@/testing/expoRouterStub');
const { PointsButton } = await import('../PointsButton');
const { BellButton } = await import('../BellButton');

beforeEach(() => {
  vi.clearAllMocks();
  nav.pathname = '/';
});
afterEach(() => cleanupHooks());

const draw = (component: unknown) => renderHook(() => callComponent(component, {})).result;
const pressOf = (tree: unknown) => allNamed(tree, 'Pressable')[0].props.onPress as () => void;
const pushCount = () => vi.mocked(router.push).mock.calls.length;

describe('the points pill (Addendum A2)', () => {
  it.each(['/', '/topics', '/exams', '/progress'])('pushes the Points screen from the %s tab, never switches a tab', (pathname) => {
    nav.pathname = pathname;
    pressOf(draw(PointsButton))();
    expect(router.push).toHaveBeenCalledWith('/points');
    expect(router.navigate).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('does nothing while Points is already in front', () => {
    nav.pathname = '/points';
    pressOf(draw(PointsButton))();
    expect(router.push).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('pushes Points only once for a quick double tap made before the header re-renders', () => {
    const press = pressOf(draw(PointsButton));
    press();
    press();
    expect(pushCount()).toBe(1);
  });

  it('is the tour target the Points steps light (Addendum A5)', () => {
    const target = allNamed(draw(PointsButton), 'TourTarget')[0];
    expect(target.props.id).toBe('header.points');
  });
});

describe('the bell (AC1)', () => {
  it('opens Notifications only once for a quick double tap', () => {
    const press = pressOf(draw(BellButton));
    press();
    press();
    expect(pushCount()).toBe(1);
  });
});
