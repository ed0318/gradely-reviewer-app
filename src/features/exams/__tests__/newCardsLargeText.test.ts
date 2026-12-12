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
const { allNamed, callComponent } = await import('@/testing/elementTree');
const { setFontScale } = await import('@/testing/reactNativeStub');
const { NewExamCard } = await import('../components/NewExamCard');
const { NewTopicCard } = await import('@/features/topics/components/NewTopicCard');

afterEach(() => {
  cleanupHooks();
  setFontScale(1);
});

const flat = (style: unknown): Record<string, unknown> => Object.assign({}, ...(Array.isArray(style) ? style.flat(Infinity) : [style]).filter(Boolean));
const cardStyle = (component: unknown, props: Record<string, unknown>) => flat(allNamed(renderHook(() => callComponent(component, props)).result, 'Card')[0].props.style);

describe('Home New exam and New topic cards', () => {
  it('at 1.0 each takes half the row beside the other', () => {
    expect(cardStyle(NewExamCard, {})).toMatchObject({ flex: 1 });
    expect(cardStyle(NewTopicCard, { onPress: vi.fn() })).toMatchObject({ flex: 1 });
  });

  it('at 2.0 neither claims a share of a row: Home stacks them in a column, each the full width at its own height', () => {
    setFontScale(2);
    expect(cardStyle(NewExamCard, {})).not.toHaveProperty('flex');
    expect(cardStyle(NewTopicCard, { onPress: vi.fn() })).not.toHaveProperty('flex');
  });
});
