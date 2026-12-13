import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { router } = await import('@/testing/expoRouterStub');
const { StudyTopicLink } = await import('../components/StudyTopicLink');

afterEach(() => cleanupHooks());

describe('the Study this topic link on Weak spots', () => {
  it('is a labelled link that opens that topic\'s flashcards', () => {
    const tree = renderHook(() => callComponent(StudyTopicLink, { topicId: 't9', topicTitle: 'Algebra' })).result;
    const press = allNamed(tree, 'Pressable')[0];
    expect(textsIn(tree)).toContain('Study this topic');
    expect(press.props.accessibilityRole).toBe('link');
    expect(press.props.accessibilityLabel).toBe('Study Algebra with flashcards');
    (press.props.onPress as () => void)();
    expect(router.push).toHaveBeenCalledWith({ pathname: '/topic/[id]/flashcards', params: { id: 't9' } });
  });
});
