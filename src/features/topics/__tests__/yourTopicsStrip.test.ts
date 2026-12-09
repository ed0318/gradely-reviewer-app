import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TopicListItem } from '@/db/records';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', async () => ({ ...(await import('@/testing/reactNativeStub')), FlatList: Object.assign(() => null, { displayName: 'FlatList' }) }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Eyebrow', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/HomeSectionEmpty', () => import('@/testing/componentStubs'));
vi.mock('@/components/HomeSectionReadError', () => import('@/testing/componentStubs'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { router } = await import('@/testing/expoRouterStub');
const { YourTopicsStrip } = await import('../components/YourTopicsStrip');
const { ShowAllLink } = await import('@/components/ShowAllLink');

type Node = { props: Record<string, unknown> };
const topic = (id: string): TopicListItem => ({ id, title: `Topic ${id}` }) as TopicListItem;

afterEach(() => cleanupHooks());
beforeEach(() => vi.clearAllMocks());

describe('Home "Your topics"', () => {
  it('heads the strip with Show all, which opens the Topics tab', () => {
    const tree = renderHook(() => callComponent(YourTopicsStrip, { topics: [topic('a'), topic('b'), topic('c')], status: 'ready', retry: vi.fn() })).result;
    const eyebrow = allNamed(tree, 'Eyebrow')[0];
    expect(eyebrow.props.label).toBe('YOUR TOPICS');
    const link = eyebrow.props.trailing as Node;
    expect(link.props.accessibilityLabel).toBe('Show all topics');
    (link.props.onPress as () => void)();
    expect(router.navigate).toHaveBeenCalledWith('/topics');
  });

  it('draws Show all as a button in the same words on every Home section', () => {
    const onPress = vi.fn();
    const tree = callComponent(ShowAllLink, { onPress, accessibilityLabel: 'Show all topics' });
    expect(textsIn(tree)).toEqual(['Show all']);
    const button = allNamed(tree, 'Pressable')[0];
    expect(button.props.accessibilityRole).toBe('button');
    (button.props.onPress as () => void)();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('with no topic, keeps its heading, dims Show all and says "No topics yet" in one card with no button', () => {
    const tree = renderHook(() => callComponent(YourTopicsStrip, { topics: [], status: 'ready', retry: vi.fn() })).result;
    const eyebrow = allNamed(tree, 'Eyebrow')[0];
    expect(eyebrow.props.label).toBe('YOUR TOPICS');
    const link = eyebrow.props.trailing as Node;
    expect(link.props.accessibilityLabel).toBe('Show all topics');
    expect(link.props.disabled).toBe(true);
    const empty = allNamed(tree, 'HomeSectionEmpty')[0];
    expect(empty.props.title).toBe('No topics yet');
    expect(empty.props.body).toBe('Make a topic above and it shows up here.');
    expect(empty.props.icon).toBe('topics');
    expect(allNamed(tree, 'Button')).toHaveLength(0);
    expect(allNamed(tree, 'FlatList')).toHaveLength(0);
  });

  it('dims Show all: same words, muted, no press, reported as disabled', () => {
    const onPress = vi.fn();
    const tree = callComponent(ShowAllLink, { onPress, accessibilityLabel: 'Show all topics', disabled: true });
    expect(textsIn(tree)).toEqual(['Show all']);
    const button = allNamed(tree, 'Pressable')[0];
    expect(button.props.accessibilityLabel).toBe('Show all topics');
    expect(button.props.accessibilityState).toEqual({ disabled: true });
    expect(button.props.disabled).toBe(true);
    expect(button.props.onPress).toBeUndefined();
  });

  it('says the read failed, with Try again, instead of the section quietly missing (no Show all, no cards)', () => {
    const retry = vi.fn();
    const tree = renderHook(() => callComponent(YourTopicsStrip, { topics: [], status: 'error', retry })).result;
    const eyebrow = allNamed(tree, 'Eyebrow')[0];
    expect(eyebrow.props.label).toBe('YOUR TOPICS');
    expect(eyebrow.props.trailing).toBeUndefined();
    expect(allNamed(tree, 'HomeSectionEmpty')).toHaveLength(0);
    expect(allNamed(tree, 'FlatList')).toHaveLength(0);
    expect(allNamed(tree, 'HomeSectionReadError')[0].props).toMatchObject({ message: "Couldn't read your topics from this phone.", isRetrying: false, onRetry: retry });
  });

  it('while Try again reads, keeps the same note, busy', () => {
    const tree = renderHook(() => callComponent(YourTopicsStrip, { topics: [], status: 'retrying', retry: vi.fn() })).result;
    expect(allNamed(tree, 'HomeSectionReadError')[0].props.isRetrying).toBe(true);
  });
});
