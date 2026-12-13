import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('../Icon', () => import('@/testing/componentStubs'));
let heldCount = 0;
vi.mock('@/features/notices/hooks', () => ({ useNewNoticeCountQuery: () => ({ data: heldCount }) }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { BellButton } = await import('../BellButton');
const { router } = await import('@/testing/expoRouterStub');

afterEach(() => cleanupHooks());
const draw = () => renderHook(() => callComponent(BellButton, {})).result;

describe('BellButton (AC1, AC2)', () => {
  it('shows no badge and a plain label when nothing is new', () => {
    heldCount = 0;
    const tree = draw();
    expect(allNamed(tree, 'Pressable')[0].props.accessibilityLabel).toBe('Notifications');
    expect(textsIn(tree)).toEqual([]);
  });

  it('shows the count, and "Notifications, N new" with the real count', () => {
    heldCount = 3;
    const tree = draw();
    expect(allNamed(tree, 'Pressable')[0].props.accessibilityLabel).toBe('Notifications, 3 new');
    expect(textsIn(tree)).toEqual(['3']);
  });

  it('caps the badge at 9+ but not the spoken count', () => {
    heldCount = 12;
    const tree = draw();
    expect(textsIn(tree)).toEqual(['9+']);
    expect(allNamed(tree, 'Pressable')[0].props.accessibilityLabel).toBe('Notifications, 12 new');
  });

  it('opens the list', () => {
    heldCount = 0;
    (allNamed(draw(), 'Pressable')[0].props.onPress as () => void)();
    expect(router.push).toHaveBeenCalledWith('/notifications');
  });
});
