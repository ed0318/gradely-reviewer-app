import { afterEach, describe, expect, it, vi } from 'vitest';

/** The RECENT SCORES count chip must wrap, not run off the right edge, at the largest text size. */

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Eyebrow', () => import('@/testing/componentStubs'));

const { setFontScale } = await import('@/testing/reactNativeStub');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { ProgressEyebrow } = await import('../components/ProgressEyebrow');

afterEach(() => setFontScale(1));

const flat = (style: unknown): Record<string, unknown> => Object.assign({}, ...(Array.isArray(style) ? style.flat(Infinity) : [style]).filter(Boolean));

describe('ProgressEyebrow at large text', () => {
  it('at normal size uses the shared Eyebrow with its count', () => {
    const tree = callComponent(ProgressEyebrow, { label: 'RECENT SCORES', count: 10 });
    expect(allNamed(tree, 'Eyebrow')[0].props).toMatchObject({ label: 'RECENT SCORES', count: 10 });
  });

  it('at large text draws a wrapping row that still holds the label and the count', () => {
    setFontScale(3);
    const tree = callComponent(ProgressEyebrow, { label: 'RECENT SCORES', count: 10 });
    expect(allNamed(tree, 'Eyebrow')).toHaveLength(0);
    expect(flat((tree as { props: { style: unknown } }).props.style)).toMatchObject({ flexWrap: 'wrap' });
    expect(textsIn(tree)).toEqual(['RECENT SCORES', '10']);
    expect(flat(allNamed(tree, 'Text')[0].props.style)).toMatchObject({ flexShrink: 1 });
  });

  it('a section with no count keeps the shared Eyebrow at any size', () => {
    setFontScale(3);
    expect(allNamed(callComponent(ProgressEyebrow, { label: 'WEAK SPOTS' }), 'Eyebrow')).toHaveLength(1);
  });
});
