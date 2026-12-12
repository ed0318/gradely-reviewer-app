import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTopicRows } from '@/features/topics/__tests__/questionFixtures';
import { createFakeQuestionStore, fakeStoreHolder } from '@/features/topics/__tests__/fakeQuestionStore';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: () => Promise.resolve({}) }));
vi.mock('@/db/repositories/questionList', async () => {
  const { fakeStoreHolder: holder } = await import('@/features/topics/__tests__/fakeQuestionStore');
  return {
    listQuestionsPage: (...args: Parameters<typeof holder.current.listQuestionsPage>) => holder.current.listQuestionsPage(...args),
  };
});
vi.mock('@/db/repositories/questionCountReads', async () => {
  const { fakeStoreHolder: holder } = await import('@/features/topics/__tests__/fakeQuestionStore');
  return {
    countQuestionsByTypeWithTotal: (...args: Parameters<typeof holder.current.countQuestionsByTypeWithTotal>) => holder.current.countQuestionsByTypeWithTotal(...args),
  };
});

const { invalidateQueries } = await import('@/lib/query');
const { renderHook, cleanupHooks, settle } = await import('@/testing/hookHarness');
const { useTopicQuestions, QUESTIONS_PAGE_SIZE } = await import('../hooks/useTopicQuestions');

const draw = async (search = '') => {
  const hook = renderHook(() => useTopicQuestions('topic-1', search));
  await settle();
  return hook;
};

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  fakeStoreHolder.current = createFakeQuestionStore(buildTopicRows({ multiple: 15, essay: 10 }));
});
afterEach(() => {
  cleanupHooks();
  vi.restoreAllMocks();
});

describe('useTopicQuestions.loadMore', () => {
  it('reads the first page, then the next one, and says it loaded', async () => {
    const hook = await draw();
    expect(hook.result.rows).toHaveLength(QUESTIONS_PAGE_SIZE);
    expect(hook.result.hasMore).toBe(true);
    const result = await hook.result.loadMore();
    expect(result).toBe('loaded');
    expect(hook.result.rows).toHaveLength(QUESTIONS_PAGE_SIZE * 2);
    expect(fakeStoreHolder.current.pageOffsets).toEqual([10]);
  });

  it('says skipped, and reads nothing, once everything is loaded', async () => {
    const hook = await draw();
    await hook.result.loadMore();
    await hook.result.loadMore();
    expect(hook.result.rows).toHaveLength(25);
    expect(hook.result.hasMore).toBe(false);
    expect(await hook.result.loadMore()).toBe('skipped');
    expect(fakeStoreHolder.current.pageOffsets).toEqual([10, 20]);
  });

  it('says failed for a page that cannot be read, keeps the rows, and the next call tries that page again', async () => {
    const hook = await draw();
    fakeStoreHolder.current.failNextPages(1);
    expect(await hook.result.loadMore()).toBe('failed');
    expect(hook.result.rows).toHaveLength(QUESTIONS_PAGE_SIZE);
    expect(hook.result.hasMore).toBe(true);
    expect(await hook.result.loadMore()).toBe('loaded');
    expect(hook.result.rows).toHaveLength(QUESTIONS_PAGE_SIZE * 2);
    expect(fakeStoreHolder.current.pageOffsets).toEqual([10, 10]);
  });

  it('shares one read between two calls made together', async () => {
    const hook = await draw();
    const open = fakeStoreHolder.current.holdPages();
    const first = hook.result.loadMore();
    const second = hook.result.loadMore();
    open();
    expect(await first).toBe('loaded');
    expect(await second).toBe('loaded');
    expect(fakeStoreHolder.current.pageOffsets).toEqual([10]);
    expect(hook.result.rows).toHaveLength(20);
  });

  it('drops a page that lands after the rows it was for were re-read', async () => {
    const hook = renderHook(() => useTopicQuestions('topic-1', ''));
    await settle();
    const open = fakeStoreHolder.current.holdPages();
    const late = hook.result.loadMore();
    hook.blur();
    invalidateQueries('questions');
    hook.focus();
    open();
    expect(await late).toBe('skipped');
    await settle();
    expect(hook.result.rows).toHaveLength(QUESTIONS_PAGE_SIZE);
  });

  it('says failed when the re-read that made the page stale could not be read, so a fill does not stall', async () => {
    const hook = renderHook(() => useTopicQuestions('topic-1', ''));
    await settle();
    const open = fakeStoreHolder.current.holdPages();
    const late = hook.result.loadMore();
    fakeStoreHolder.current.failNextFirstPages(1);
    hook.blur();
    invalidateQueries('questions');
    hook.focus();
    expect(await hook.result.loadMore()).toBe('failed');
    open();
    expect(await late).toBe('failed');
    expect(hook.result.status).toBe('ready');
    expect(hook.result.rows).toHaveLength(QUESTIONS_PAGE_SIZE);
  });

  it('sets nothing after the screen closed', async () => {
    const hook = await draw();
    const open = fakeStoreHolder.current.holdPages();
    const late = hook.result.loadMore();
    hook.unmount();
    open();
    expect(await late).toBe('skipped');
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('an Undo whose place is past the loaded rows is not inserted: counts and hasMore are put right and the next page brings it', async () => {
    const hook = await draw();
    // Only questions 1 to 10 are loaded; question 15 was deleted (while 1 to 20 showed) and comes back after a new read of the list.
    const restored = { question: { ...hook.result.rows[0].question, id: 'q-15' }, number: 15 };
    hook.result.applyRestored(restored);
    expect(hook.result.rows).toHaveLength(QUESTIONS_PAGE_SIZE);
    expect(hook.result.rows.map((row) => row.question.id)).not.toContain('q-15');
    expect(hook.result.hasMore).toBe(true);
    expect(hook.result.totalCount).toBe(26);
    // The next page starts right after the last loaded row: no skip, no repeat.
    expect(await hook.result.loadMore()).toBe('loaded');
    expect(fakeStoreHolder.current.pageOffsets).toEqual([10]);
    expect(hook.result.rows.map((row) => row.number)).toEqual(Array.from({ length: 20 }, (_, index) => index + 1));
  });

  it('an Undo inside the loaded rows goes back in its place and renumbers the rows after it', async () => {
    const hook = await draw();
    await hook.result.loadMore();
    const removed = hook.result.rows[4];
    hook.result.applyRemoved(removed.question);
    expect(hook.result.rows).toHaveLength(19);
    hook.result.applyRestored(removed);
    expect(hook.result.rows).toHaveLength(20);
    expect(hook.result.rows[4].question.id).toBe(removed.question.id);
    expect(hook.result.rows.map((row) => row.number)).toEqual(Array.from({ length: 20 }, (_, index) => index + 1));
  });

  it('leaves delete and Undo in place, with no re-read', async () => {
    const hook = await draw();
    const removed = hook.result.rows[0];
    hook.result.applyRemoved(removed.question);
    expect(hook.result.rows).toHaveLength(QUESTIONS_PAGE_SIZE - 1);
    expect(hook.result.counts.multiple).toBe(14);
    hook.result.applyRestored(removed);
    expect(hook.result.rows[0].question.id).toBe(removed.question.id);
    expect(hook.result.counts.multiple).toBe(15);
    expect(fakeStoreHolder.current.listQuestionsPage).toHaveBeenCalledTimes(1);
  });
});
