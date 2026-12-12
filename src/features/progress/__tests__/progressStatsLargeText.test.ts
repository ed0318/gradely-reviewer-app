import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/layout/useLayout', () => ({ LARGE_TEXT: 1.3 }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent } = await import('@/testing/elementTree');
const { setFontScale } = await import('@/testing/reactNativeStub');
const { ProgressStats } = await import('../components/ProgressStats');

afterEach(() => {
  cleanupHooks();
  setFontScale(1);
});

const stats = { bestFraction: 1, averageFraction: 0.8, tries: 3 } as Parameters<typeof ProgressStats>[0]['stats'];
const draw = () => renderHook(() => callComponent(ProgressStats, { stats })).result;
// Stat is a child component, so its props are read off the element: hasRule and isStacked.
const statProps = (tree: unknown) => allNamed(tree, 'Stat').map((stat) => stat.props);

describe('ProgressStats', () => {
  it('at 1.0 is a row of three with a rule down the right of the first two', () => {
    const tree = draw();
    expect(allNamed(tree, 'Card')[0].props.style).toEqual({ flexDirection: 'row' });
    expect(statProps(tree).map((props) => [props.hasRule, props.isStacked])).toEqual([[true, false], [true, false], [false, false]]);
  });

  it('at 2.0 is a column of three, the rules flat under the first two', () => {
    setFontScale(2);
    const tree = draw();
    expect(allNamed(tree, 'Card')[0].props.style).toEqual({ flexDirection: 'column' });
    expect(statProps(tree).map((props) => [props.hasRule, props.isStacked])).toEqual([[true, true], [true, true], [false, true]]);
  });
});
