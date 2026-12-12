import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TopicQuestion } from '@/db/records';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/topics', () => ({ getTopic: vi.fn() }));
vi.mock('@/db/repositories/questions', () => ({ countQuestionsByTopic: vi.fn(), listQuestionsByTopic: vi.fn() }));
vi.mock('@/features/study/studyFiles', () => ({ readFlashcardState: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { getTopic } = await import('@/db/repositories/topics');
const { countQuestionsByTopic, listQuestionsByTopic } = await import('@/db/repositories/questions');
const { readFlashcardState } = await import('@/features/study/studyFiles');
const { useFlashcardData } = await import('../hooks/useFlashcardData');

const QUESTION: TopicQuestion = { id: 'q1', topicId: 'topic-1', question: 'Q', point: 1, sortingOrder: 1, type: 'identification', answer: 'A' };
const TOPIC = { id: 'topic-1', title: 'Algebra' } as Awaited<ReturnType<typeof getTopic>>;
const STATE = { knownIds: new Set(['q1']), prefs: { order: 'shuffled', subset: 'all' } as const };

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.clearAllMocks();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.mocked(getTopic).mockResolvedValue(TOPIC);
  vi.mocked(countQuestionsByTopic).mockResolvedValue(1);
  vi.mocked(listQuestionsByTopic).mockResolvedValue([QUESTION]);
  vi.mocked(readFlashcardState).mockResolvedValue(STATE);
});
afterEach(() => {
  cleanupHooks();
  warn.mockRestore();
});

describe('useFlashcardData', () => {
  it('loads the topic, every question in two queries, and the saved state', async () => {
    const hook = renderHook(() => useFlashcardData('topic-1'));
    expect(hook.result.data.status).toBe('loading');
    await settle();
    expect(hook.result.data).toEqual({ status: 'ready', topic: { id: 'topic-1', title: 'Algebra' }, questions: [QUESTION], state: STATE });
    expect(listQuestionsByTopic).toHaveBeenCalledWith({}, 'topic-1', { limit: 1, offset: 0 });
  });

  it('reads no questions for an empty topic', async () => {
    vi.mocked(countQuestionsByTopic).mockResolvedValue(0);
    const hook = renderHook(() => useFlashcardData('topic-1'));
    await settle();
    expect(hook.result.data).toMatchObject({ status: 'ready', questions: [] });
    expect(listQuestionsByTopic).not.toHaveBeenCalled();
  });

  it('says the topic is missing when it was deleted', async () => {
    vi.mocked(getTopic).mockResolvedValue(null);
    const hook = renderHook(() => useFlashcardData('topic-1'));
    await settle();
    expect(hook.result.data.status).toBe('missing');
  });

  it('shows an error, and Try again reads again', async () => {
    vi.mocked(countQuestionsByTopic).mockRejectedValueOnce(new Error('locked'));
    const hook = renderHook(() => useFlashcardData('topic-1'));
    await settle();
    expect(hook.result.data.status).toBe('error');
    hook.result.retry();
    expect(hook.result.data.status).toBe('loading');
    await settle();
    expect(hook.result.data.status).toBe('ready');
  });

  it('sets nothing after the screen is left', async () => {
    const pending = deferred<NonNullable<typeof TOPIC>>();
    vi.mocked(getTopic).mockReturnValueOnce(pending.promise);
    const hook = renderHook(() => useFlashcardData('topic-1'));
    hook.unmount();
    pending.resolve(TOPIC as NonNullable<typeof TOPIC>);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
