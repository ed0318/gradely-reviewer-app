import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/layout/useLayout', () => ({ LARGE_TEXT: 1.3 }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { NewExamCard } = await import('../components/NewExamCard');
const { NewTopicCard } = await import('@/features/topics/components/NewTopicCard');

afterEach(() => cleanupHooks());

const draw = (component: unknown, props: Record<string, unknown>) => renderHook(() => callComponent(component, props)).result;
const labelOf = (tree: unknown) => allNamed(tree, 'Pressable')[0].props.accessibilityLabel;

describe('Home on a fresh phone (no topics)', () => {
  it('New exam says it needs a topic, and stays tappable', () => {
    const tree = draw(NewExamCard, { hasNoTopics: true });
    expect(textsIn(tree)).toContain('Needs a topic');
    expect(textsIn(tree)).not.toContain('0.25 points per item');
    expect(labelOf(tree)).toBe('New exam. Needs a topic first.');
    expect(allNamed(tree, 'Pressable')[0].props.onPress).toBeTypeOf('function');
  });

  it('New exam keeps its price line once there is a topic', () => {
    const tree = draw(NewExamCard, {});
    expect(textsIn(tree)).toContain('0.25 points per item');
    expect(labelOf(tree)).toBe('New exam, 0.25 points per item');
  });

  it('New topic leads with the navy card only as the first step', () => {
    const first = allNamed(draw(NewTopicCard, { onPress: vi.fn(), isFirstStep: true }), 'Card')[0].props.style as unknown[];
    const later = allNamed(draw(NewTopicCard, { onPress: vi.fn() }), 'Card')[0].props.style as unknown[];
    expect(first.filter(Boolean).length).toBeGreaterThan(later.filter(Boolean).length);
  });
});
