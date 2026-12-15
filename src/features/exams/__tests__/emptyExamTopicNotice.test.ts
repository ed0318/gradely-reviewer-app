import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/FormMessage', () => import('@/testing/componentStubs'));

const { router } = await import('@/testing/expoRouterStub');
const { allNamed, callComponent } = await import('@/testing/elementTree');
const { EmptyExamTopicNotice } = await import('../components/EmptyExamTopicNotice');
const { describeAddQuestionsLabel, shortenTopicTitle } = await import('../addQuestionsLabel');

afterEach(() => vi.clearAllMocks());

describe('New exam on an empty topic (R-9)', () => {
  it('says so, and offers the one live primary action, which replaces this screen with the topic', () => {
    const tree = callComponent(EmptyExamTopicNotice, { topicId: 'topic-7', topicTitle: 'Fractions' });
    expect(allNamed(tree, 'FormMessage')[0].props.text).toBe('This topic has no questions yet');
    const button = allNamed(tree, 'Button')[0];
    expect(button.props).toMatchObject({ label: 'Add questions to Fractions', accessibilityLabel: 'Add questions to Fractions', accessibilityHint: 'Opens the topic' });
    expect(button.props.variant).toBeUndefined();
    (button.props.onPress as () => void)();
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/topic/[id]', params: { id: 'topic-7' } });
    expect(router.push).not.toHaveBeenCalled();
  });

  it('shortens a long topic name in the middle at 24 characters, and speaks the whole name', () => {
    const title = 'Civil Service Numerical Ability and Reasoning';
    const short = shortenTopicTitle(title);
    expect(short).toHaveLength(24);
    expect(short).toContain('…');
    expect(short.startsWith('Civil Serv')).toBe(true);
    expect(short.endsWith('Reasoning')).toBe(true);
    expect(describeAddQuestionsLabel(title)).toBe(`Add questions to ${short}`);
    const tree = callComponent(EmptyExamTopicNotice, { topicId: 't', topicTitle: title });
    expect(allNamed(tree, 'Button')[0].props.accessibilityLabel).toBe(`Add questions to ${title}`);
  });

  it('keeps a name of 24 characters or fewer whole', () => {
    expect(shortenTopicTitle('Sining ng Pilipinas ñ')).toBe('Sining ng Pilipinas ñ');
    expect(shortenTopicTitle('x'.repeat(24))).toBe('x'.repeat(24));
  });
});
