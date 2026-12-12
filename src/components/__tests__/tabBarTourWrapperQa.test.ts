import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * QA, T6 of docs/specs/reviewer-guide-and-tour.md, loose end (b): "the tab indicator rules stayed lit on tabs visited
 * before" (iOS simulator). This checks the JS side of the tab bar with the tour wrappers (D19): one stable wrapper
 * per route, keyed as the items were, and exactly one item marked focused after each tab change. The indicator's
 * fade itself is a Reanimated `withTiming` on the native side, which Node cannot run.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', async () => ({
  ...(await import('@/testing/reactNativeStub')),
  Keyboard: { addListener: () => ({ remove: () => undefined }), dismiss: () => undefined },
}));
vi.mock('react-native-reanimated', () => ({
  default: { View: Object.assign(() => null, { displayName: 'AnimatedView' }) },
  useSharedValue: (value: number) => ({ value }),
  useAnimatedStyle: () => ({}),
  withTiming: (value: number) => value,
}));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }) }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('expo-file-system', () => import('../../features/backup/__tests__/fakeFileSystem'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/layout/useLayout', () => ({ useLayout: () => ({ tablet: false }) }));
vi.mock('../Icon', () => import('@/testing/componentStubs'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed } = await import('@/testing/elementTree');
const { TabBar } = await import('../TabBar');

afterEach(() => cleanupHooks());

const ROUTES = ['index', 'topics', 'exams', 'progress', 'points'].map((name) => ({ key: `${name}-key`, name }));

function mountBar() {
  let index = 0;
  const navigation = { emit: vi.fn(() => ({ defaultPrevented: false })), navigate: vi.fn() };
  const hook = renderHook(() => TabBar({ state: { index, routes: ROUTES }, navigation } as never));
  return {
    open(next: number) {
      index = next;
      hook.rerender();
    },
    wrappers: () => allNamed(hook.result, 'TourTarget'),
    items: () => allNamed(hook.result, 'TabItem'),
    navigation,
  };
}

describe('the tab bar with the tour wrappers (D19)', () => {
  it('wraps each tab once, keyed by its route as the items were, filling its share of the row, never focus-gated', () => {
    const bar = mountBar();
    const wrappers = bar.wrappers();
    expect(wrappers.map((wrapper) => wrapper.key)).toEqual(ROUTES.map((route) => route.key));
    expect(wrappers.map((wrapper) => wrapper.props.id)).toEqual(['tab.home', 'tab.topics', 'tab.exams', 'tab.progress', 'tab.points']);
    for (const wrapper of wrappers) {
      expect(wrapper.props.isFocusGated).toBe(false);
      expect(wrapper.props.style).toEqual({ flex: 1 });
      // Not an accessibility element itself: the item inside still reads "Topics, tab, 2 of 5".
      expect(wrapper.props.accessible).not.toBe(true);
    }
  });

  it('marks exactly one item focused after every tab change, so only that rule is asked to show', () => {
    const bar = mountBar();
    for (const next of [1, 3, 0, 4, 2]) {
      bar.open(next);
      const focused = bar.items().map((item) => item.props.focused);
      expect(focused).toEqual(ROUTES.map((_, position) => position === next));
    }
  });

  it('a press on the lit tab still navigates (the tap reaches the real tab)', () => {
    const bar = mountBar();
    (bar.items()[4].props.onPress as () => void)();
    expect(bar.navigation.navigate).toHaveBeenCalledWith('points');
  });
});
