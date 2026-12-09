import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WeakSpotsRead } from '../hooks/useWeakSpots';
import { ALL_TOPICS, type TopicFilterOptions } from '../weakSpotsTopicFilter';

const read = vi.hoisted(() => ({ result: null as unknown, choices: [] as string[], onChoiceGone: null as null | ((options: unknown) => void) }));

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('../hooks/useWeakSpots', () => ({
  useWeakSpots: (choice: string, onChoiceGone: (options: unknown) => void) => {
    read.choices.push(choice);
    read.onChoiceGone = onChoiceGone;
    return read.result;
  },
}));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { AccessibilityInfo } = await import('react-native');
const { useWeakSpotsTopicFilter } = await import('../hooks/useWeakSpotsTopicFilter');

const OPTIONS: TopicFilterOptions = {
  allCount: 55,
  topics: [
    { topicId: 't1', title: 'Algebra basics', attemptCount: 42 },
    { topicId: 't2', title: 'Geometry', attemptCount: 1 },
  ],
};
const announce = vi.mocked(AccessibilityInfo.announceForAccessibility);
const readWith = (options: TopicFilterOptions | null): WeakSpotsRead => ({ status: 'loading', options, retry: vi.fn() });

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  read.choices = [];
  read.result = readWith(OPTIONS);
});

describe('useWeakSpotsTopicFilter', () => {
  it('starts on All topics and reads for it', () => {
    const hook = renderHook(() => useWeakSpotsTopicFilter());
    expect(hook.result.choice).toBe(ALL_TOPICS);
    expect(read.choices[0]).toBe(ALL_TOPICS);
  });

  it('reads for the topic that is chosen, and announces it from the count in the index', () => {
    const hook = renderHook(() => useWeakSpotsTopicFilter());
    hook.result.choose('t1');
    expect(hook.result.choice).toBe('t1');
    expect(read.choices.at(-1)).toBe('t1');
    expect(announce).toHaveBeenCalledWith('Weak spots from Algebra basics, last 30 attempts');
  });

  it('announces a small topic by its count, and All topics by the whole', () => {
    const hook = renderHook(() => useWeakSpotsTopicFilter());
    hook.result.choose('t2');
    expect(announce).toHaveBeenLastCalledWith('Weak spots from Geometry, 1 attempt');
    hook.result.choose(ALL_TOPICS);
    expect(announce).toHaveBeenLastCalledWith('Weak spots from all your exams, last 30 attempts');
  });

  it('goes back to All topics, announced, from "Show all topics"', () => {
    const hook = renderHook(() => useWeakSpotsTopicFilter());
    hook.result.choose('t1');
    hook.result.showAllTopics();
    expect(hook.result.choice).toBe(ALL_TOPICS);
    expect(announce).toHaveBeenLastCalledWith('Weak spots from all your exams, last 30 attempts');
  });

  it('says nothing when the options are not known yet', () => {
    read.result = readWith(null);
    const hook = renderHook(() => useWeakSpotsTopicFilter());
    hook.result.choose('t1');
    expect(announce).not.toHaveBeenCalled();
  });

  it('keeps the choice while the options are not known (a retry reads them afresh)', () => {
    const hook = renderHook(() => useWeakSpotsTopicFilter());
    hook.result.choose('t1');
    read.result = readWith(null);
    hook.rerender();
    expect(hook.result.choice).toBe('t1');
  });

  it('falls back to All topics, announced, when a read finds the chosen topic gone', () => {
    const hook = renderHook(() => useWeakSpotsTopicFilter());
    hook.result.choose('t2');
    announce.mockClear();
    read.onChoiceGone?.({ allCount: 43, topics: [OPTIONS.topics[0]] });
    expect(hook.result.choice).toBe(ALL_TOPICS);
    expect(read.choices.at(-1)).toBe(ALL_TOPICS);
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Weak spots from all your exams, last 30 attempts');
  });

  it('announces the fall back by its count when there are fewer than 30 attempts', () => {
    const hook = renderHook(() => useWeakSpotsTopicFilter());
    hook.result.choose('t2');
    announce.mockClear();
    read.onChoiceGone?.({ allCount: 4, topics: [] });
    expect(announce).toHaveBeenCalledWith('Weak spots from all your exams, 4 attempts');
  });

  it('hands the read the same fall-back function every render, so the read is not restarted', () => {
    const hook = renderHook(() => useWeakSpotsTopicFilter());
    const first = read.onChoiceGone;
    hook.result.choose('t1');
    expect(read.onChoiceGone).toBe(first);
  });
});
