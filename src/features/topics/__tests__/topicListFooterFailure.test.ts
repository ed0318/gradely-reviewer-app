import { describe, expect, it, vi } from 'vitest';

/** The Topics tab's footer: the count at the end, Try again after a read failed behind the rows held. */

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));

const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { TopicListFooter } = await import('../components/TopicListFooter');
const { TOPICS_MORE_ERROR } = await import('../topicsListView');

describe('TopicListFooter', () => {
  it('shows what went wrong and a Try again that calls retry, with the rows held above it', () => {
    const onRetry = vi.fn();
    const tree = callComponent(TopicListFooter, { isExhausted: true, count: 3, hasMoreFailed: true, onRetry });
    expect(textsIn(tree)).toEqual([TOPICS_MORE_ERROR]);
    const [button] = allNamed(tree, 'Button');
    expect(button.props.label).toBe('Try again');
    (button.props.onPress as () => void)();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows the count at the end when nothing failed', () => {
    expect(textsIn(callComponent(TopicListFooter, { isExhausted: true, count: 3 }))).toEqual(["That's everyone · 3 topics"]);
  });
});
