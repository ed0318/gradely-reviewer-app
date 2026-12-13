import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * QA (Addendum A2; AC1): the points pill in a tab's header switches to the Points tab and the bell opens its pushed
 * screen, neither a second copy.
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
  it.each(['/', '/topics', '/exams', '/progress', '/points'])('switches to the Points tab from %s with navigate, never pushes a second copy', (pathname) => {
    nav.pathname = pathname;
    pressOf(draw(PointsButton))();
    expect(router.navigate).toHaveBeenCalledWith('/points');
    expect(router.push).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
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
