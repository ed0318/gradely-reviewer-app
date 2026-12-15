import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WeakSpotsTopicFilter } from '../hooks/useWeakSpotsTopicFilter';
import { ALL_TOPICS, type TopicFilterOptions } from '../weakSpotsTopicFilter';

/**
 * QA for R-4 and D-6 (docs/specs/reviewer-redesign.md): Progress opened from a topic's "See progress for this topic".
 * The `topicId` param is read once and cleared; a topic with a finished exam is chosen; one with none stays on All
 * topics with a note that goes when the student picks a topic; a second visit from a topic works again.
 */

const route = vi.hoisted(() => ({ topicId: undefined as string | string[] | undefined, setParams: null as unknown as ReturnType<typeof vi.fn> }));

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', async () => {
  const { vi: mocks } = await import('vitest');
  route.setParams = mocks.fn((params: { topicId?: string }) => {
    route.topicId = params.topicId;
  });
  const router = { setParams: route.setParams };
  return { useLocalSearchParams: () => ({ topicId: route.topicId }), useRouter: () => router };
});

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { useProgressTopicLink } = await import('../hooks/useProgressTopicLink');

const MENU: TopicFilterOptions = {
  allCount: 7,
  topics: [
    { topicId: 'algebra', title: 'Algebra', attemptCount: 5 },
    { topicId: 'geometry', title: 'Geometry', attemptCount: 2 },
  ],
};

/** The TOPIC filter as Progress holds it: `choose` changes the choice, as the real hook does. */
const filter = vi.hoisted(() => ({ choice: '', options: null as TopicFilterOptions | null, choose: null as unknown as ReturnType<typeof vi.fn> }));

const draw = () => renderHook(() => useProgressTopicLink(filter as unknown as WeakSpotsTopicFilter));

beforeEach(() => {
  route.topicId = undefined;
  route.setParams.mockClear();
  filter.choice = ALL_TOPICS;
  filter.options = MENU;
  filter.choose = vi.fn((next: string) => {
    filter.choice = next;
  });
});
afterEach(() => cleanupHooks());

describe('Progress opened with a topic (R-4)', () => {
  it('chooses a topic that has a finished exam, once, and clears the param', () => {
    route.topicId = 'algebra';
    const hook = draw();
    expect(filter.choose).toHaveBeenCalledTimes(1);
    expect(filter.choose).toHaveBeenCalledWith('algebra');
    expect(route.setParams).toHaveBeenCalledWith({ topicId: undefined });
    hook.rerender();
    hook.rerender();
    expect(filter.choose).toHaveBeenCalledTimes(1);
    expect(hook.result.noExamTopicId).toBeNull();
  });

  it('waits for the TOPIC menu, then chooses the topic', () => {
    route.topicId = 'geometry';
    filter.options = null;
    const hook = draw();
    expect(filter.choose).not.toHaveBeenCalled();
    expect(hook.result.noExamTopicId).toBeNull();
    filter.options = MENU;
    hook.rerender();
    expect(filter.choose).toHaveBeenCalledWith('geometry');
  });

  it('stays on All topics for a topic with exams but no finished attempt, and names it for the note (D-6)', () => {
    filter.choice = 'geometry';
    route.topicId = 'never-finished';
    const hook = draw();
    expect(filter.choose).toHaveBeenCalledWith(ALL_TOPICS);
    expect(filter.choose).not.toHaveBeenCalledWith('never-finished');
    expect(hook.result.noExamTopicId).toBe('never-finished');
  });

  it('does not re-choose All topics when it is already the choice', () => {
    route.topicId = 'never-finished';
    const hook = draw();
    expect(filter.choose).not.toHaveBeenCalled();
    expect(hook.result.noExamTopicId).toBe('never-finished');
  });

  it('drops the note once the student picks a topic, and never pulls the choice back', () => {
    route.topicId = 'never-finished';
    const hook = draw();
    hook.result.chooseTopic('algebra');
    hook.rerender();
    expect(filter.choice).toBe('algebra');
    expect(hook.result.noExamTopicId).toBeNull();
    hook.rerender();
    expect(filter.choice).toBe('algebra');
  });

  it('a later plain visit to the tab keeps what the student chose', () => {
    route.topicId = 'algebra';
    const hook = draw();
    hook.result.chooseTopic('geometry');
    hook.rerender();
    expect(route.topicId).toBeUndefined();
    expect(filter.choice).toBe('geometry');
  });

  it('a second See progress from the same topic chooses it again after the student moved away', () => {
    route.topicId = 'algebra';
    const hook = draw();
    hook.result.chooseTopic('geometry');
    hook.rerender();
    route.topicId = 'algebra';
    hook.rerender();
    expect(filter.choice).toBe('algebra');
    expect(route.setParams).toHaveBeenCalledTimes(2);
  });

  it('does nothing with no param, a blank one or the All token', () => {
    for (const value of [undefined, '', ALL_TOPICS]) {
      route.topicId = value;
      const hook = draw();
      expect(hook.result.noExamTopicId).toBeNull();
      cleanupHooks();
    }
    expect(filter.choose).not.toHaveBeenCalled();
    expect(route.setParams).not.toHaveBeenCalled();
  });

  it('chooseTopic passes the pick straight to the TOPIC filter', () => {
    const hook = draw();
    hook.result.chooseTopic('geometry');
    expect(filter.choose).toHaveBeenCalledWith('geometry');
  });
});
