import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FinishedAttemptItem } from '@/db/repositories/attempts';
import { buildAttempt } from '@/db/testing/fixtures';

/** The paging of the attempt index: how many pages are read, and when it stops. The database is stubbed. */

const store = vi.hoisted(() => ({ total: 0, failOffset: -1 as number, onPage: null as null | ((offset: number) => void) }));
const listPage = vi.hoisted(() => vi.fn());
const listExams = vi.hoisted(() => vi.fn());

vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})), queueWrite: vi.fn() }));
vi.mock('@/db/repositories/attempts', () => ({ listFinishedAttemptsPage: listPage }));
vi.mock('@/db/repositories/progress', () => ({ listProgressExams: listExams, getExamProgressStats: vi.fn(), listLatestFinishedScores: vi.fn() }));
vi.mock('@/features/exams/attemptActions', () => ({ readAttemptContent: vi.fn() }));

const { loadWeakSpotsIndex, INDEX_PAGE_SIZE, INDEX_MAX_PAGES } = await import('../actions');

const attemptAt = (position: number): FinishedAttemptItem => ({
  ...buildAttempt({ id: `attempt-${position}`, examId: `exam-${position % 3}`, status: 'finished', finishedAt: 100_000 - position }),
  examName: `Exam ${position % 3}`,
  topicId: position % 3 === 0 ? null : `topic-${position % 3}`,
});

beforeEach(() => {
  vi.clearAllMocks();
  store.failOffset = -1;
  store.onPage = null;
  listPage.mockImplementation(async (_database: unknown, page: { limit: number; offset: number }) => {
    store.onPage?.(page.offset);
    if (page.offset === store.failOffset) throw new Error('disk');
    const count = Math.max(0, Math.min(page.limit, store.total - page.offset));
    return Array.from({ length: count }, (_, index) => attemptAt(page.offset + index));
  });
  listExams.mockResolvedValue([
    { examId: 'exam-1', name: 'Exam 1', topicTitle: 'Algebra', tries: 1, bestFraction: null },
    { examId: 'exam-2', name: 'Exam 2', topicTitle: 'Geometry', tries: 1, bestFraction: null },
  ]);
});

const pageOffsets = () => listPage.mock.calls.map(([, page]) => page.offset);

describe('loadWeakSpotsIndex', () => {
  it('reads one page of 200 for a typical student, and the exams beside it', async () => {
    store.total = 55;
    const index = await loadWeakSpotsIndex(new AbortController().signal);
    expect(index).toHaveLength(55);
    expect(listPage).toHaveBeenCalledTimes(1);
    expect(listPage.mock.calls[0][1]).toEqual({ limit: INDEX_PAGE_SIZE, offset: 0 });
    expect(listExams).toHaveBeenCalledTimes(1);
  });

  it('gives each attempt the title of its exam topic, and null for a deleted topic', async () => {
    store.total = 3;
    const index = await loadWeakSpotsIndex(new AbortController().signal);
    expect(index.map((entry) => entry.topicTitle)).toEqual([null, 'Algebra', 'Geometry']);
  });

  it('reads 450 attempts in 3 pages and stops on the short one', async () => {
    store.total = 450;
    const index = await loadWeakSpotsIndex(new AbortController().signal);
    expect(index).toHaveLength(450);
    expect(pageOffsets()).toEqual([0, 200, 400]);
  });

  it('asks for one more page when the count is a whole number of pages, then stops on the empty one', async () => {
    store.total = 400;
    expect(await loadWeakSpotsIndex(new AbortController().signal)).toHaveLength(400);
    expect(pageOffsets()).toEqual([0, 200, 400]);
  });

  it('stops at 10 pages for 2,500 attempts', async () => {
    store.total = 2500;
    const index = await loadWeakSpotsIndex(new AbortController().signal);
    expect(index).toHaveLength(INDEX_MAX_PAGES * INDEX_PAGE_SIZE);
    expect(listPage).toHaveBeenCalledTimes(INDEX_MAX_PAGES);
  });

  it('stops between pages once it is aborted', async () => {
    store.total = 2500;
    const controller = new AbortController();
    store.onPage = (offset) => {
      if (offset === 200) controller.abort();
    };
    await loadWeakSpotsIndex(controller.signal);
    expect(pageOffsets()).toEqual([0, 200]);
  });

  it('fails the whole read when a page fails', async () => {
    store.total = 900;
    store.failOffset = 400;
    await expect(loadWeakSpotsIndex(new AbortController().signal)).rejects.toThrow('disk');
  });

  it('has an empty index when nothing was finished', async () => {
    store.total = 0;
    expect(await loadWeakSpotsIndex(new AbortController().signal)).toEqual([]);
  });
});
