import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Divider', () => import('@/testing/componentStubs'));
vi.mock('@/components/PagerButton', () => ({ PagerButton: Object.assign(() => null, { displayName: 'PagerButton' }) }));

const { allNamed } = await import('@/testing/elementTree');
const { MusicTrackPager } = await import('../components/MusicTrackPager');

type Props = Record<string, unknown>;

const pager = (overrides: Partial<Parameters<typeof MusicTrackPager>[0]> = {}) => {
  const handlers = { onPrevious: vi.fn(), onNext: vi.fn() };
  const tree = MusicTrackPager({ rangeText: '1–5 of 13', spokenRangeText: 'Tracks 1 to 5 of 13', hasPrevious: false, hasNext: true, ...handlers, ...overrides });
  const [previous, next] = allNamed(tree, 'PagerButton').map((element) => element.props as Props);
  return { tree, previous, next, handlers };
};

describe('the Prev / Next row', () => {
  it('has Prev on the left and Next on the right, each with its spoken name', () => {
    const { previous, next } = pager();
    expect(previous).toMatchObject({ label: 'Prev', direction: 'previous', accessibilityLabel: 'Previous page' });
    expect(next).toMatchObject({ label: 'Next', direction: 'next', accessibilityLabel: 'Next page' });
  });

  it('shows the range in the middle with its own spoken form', () => {
    const { tree } = pager();
    const text = allNamed(tree, 'Text')[0].props as Props;
    expect(text.children).toBe('1–5 of 13');
    expect(text.accessibilityLabel).toBe('Tracks 1 to 5 of 13');
  });

  it('turns Prev off on the first page and Next off on the last', () => {
    expect(pager({ hasPrevious: false, hasNext: true })).toMatchObject({ previous: { isDisabled: true }, next: { isDisabled: false } });
    expect(pager({ hasPrevious: true, hasNext: true })).toMatchObject({ previous: { isDisabled: false }, next: { isDisabled: false } });
    expect(pager({ hasPrevious: true, hasNext: false })).toMatchObject({ previous: { isDisabled: false }, next: { isDisabled: true } });
  });

  it('hands the page changes to the buttons', () => {
    const { previous, next, handlers } = pager({ hasPrevious: true });
    (previous.onPress as () => void)();
    (next.onPress as () => void)();
    expect(handlers.onPrevious).toHaveBeenCalledOnce();
    expect(handlers.onNext).toHaveBeenCalledOnce();
  });
});
