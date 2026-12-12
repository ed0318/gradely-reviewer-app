import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TopicQuestion } from '@/db/records';

/**
 * B1 for the flashcard deck's read (docs/specs/reviewer-query-layer.md, rules 1 to 7): key
 * ["questions","flashcards",{topicId}], one read on open, none on a refocus, a topic save's mark read once on return,
 * `STALE` once, and a close mid-read that stops before the next statement and sets nothing.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/topics', () => ({ getTopic: vi.fn() }));
vi.mock('@/db/repositories/questions', () => ({ countQuestionsByTopic: vi.fn(), listQuestionsByTopic: vi.fn() }));
vi.mock('@/features/study/studyFiles', () => ({ readFlashcardState: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { getTopic } = await import('@/db/repositories/topics');
const { countQuestionsByTopic, listQuestionsByTopic } = await import('@/db/repositories/questions');
const { readFlashcardState } = await import('@/features/study/studyFiles');
const { invalidateQueries, invalidateQueriesExcept, updateQueryData } = await import('@/lib/query/queryInvalidation');
const { STALE } = await import('@/lib/query/queryKeys');
const { useFlashcardData } = await import('../hooks/useFlashcardData');

const QUESTION: TopicQuestion = { id: 'q1', topicId: 'topic-1', question: 'Q', point: 1, sortingOrder: 1, type: 'identification', answer: 'A' };
const TOPIC = { id: 'topic-1', title: 'Algebra' } as NonNullable<Awaited<ReturnType<typeof getTopic>>>;
const STATE = { knownIds: new Set(['q1']), prefs: { order: 'shuffled', subset: 'all' } as const };

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.mocked(getTopic).mockResolvedValue(TOPIC);
  vi.mocked(countQuestionsByTopic).mockResolvedValue(1);
  vi.mocked(listQuestionsByTopic).mockResolvedValue([QUESTION]);
  vi.mocked(readFlashcardState).mockResolvedValue(STATE);
});

describe('useFlashcardData on the query layer', () => {
  it('has the key for its topic and reads once on open', async () => {
    const hook = renderHook(() => useFlashcardData('topic-1'));
    await settle();
    expect(getTopic).toHaveBeenCalledTimes(1);
    invalidateQueries(['questions', 'flashcards', { topicId: 'other' }]);
    await settle();
    expect(getTopic).toHaveBeenCalledTimes(1);
    expect(hook.result.data).toMatchObject({ status: 'ready', questions: [QUESTION] });
  });

  it('coming back to the front reads nothing; a topic save marked while behind reads once on return', async () => {
    const hook = renderHook(() => useFlashcardData('topic-1'));
    await settle();
    hook.blur();
    hook.focus();
    await settle();
    expect(getTopic).toHaveBeenCalledTimes(1);
    hook.blur();
    invalidateQueriesExcept([['questions', 'detail']], ['topics', 'questions']);
    await settle();
    expect(getTopic).toHaveBeenCalledTimes(1);
    hook.focus();
    await settle();
    expect(getTopic).toHaveBeenCalledTimes(2);
  });

  it('STALE reads once', async () => {
    renderHook(() => useFlashcardData('topic-1'));
    await settle();
    updateQueryData(['questions', 'flashcards'], () => STALE);
    await settle();
    expect(getTopic).toHaveBeenCalledTimes(2);
  });

  it('closing the deck mid-read stops before the questions are read and sets nothing', async () => {
    const pending = deferred<NonNullable<typeof TOPIC>>();
    vi.mocked(getTopic).mockReturnValueOnce(pending.promise);
    const hook = renderHook(() => useFlashcardData('topic-1'));
    await settle();
    hook.unmount();
    pending.resolve(TOPIC);
    await settle();
    expect(listQuestionsByTopic).not.toHaveBeenCalled();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
