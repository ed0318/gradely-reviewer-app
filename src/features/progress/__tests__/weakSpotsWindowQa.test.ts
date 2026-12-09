import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FinishedAttemptItem } from '@/db/repositories/attempts';
import { buildAttempt } from '@/db/testing/fixtures';
import { buildContent, type ItemSpec } from './weakSpotsFixtures';

/**
 * QA for the Weak spots topic filter's data (spec reviewer-weak-spots-topic-filter.md, AC1, AC2, D3 to D6 and the
 * accepted limit): the 2,000-attempt cap of the index read and what it leaves out of the menu, the window a topic
 * gets when it has 29, 30 or 31 attempts spread deep in the index, and the attempts of deleted topics, which
 * count under All topics only. The database is stubbed; everything above it is real.
 */

const store = vi.hoisted(() => ({ attempts: [] as unknown[] }));
const listPage = vi.hoisted(() => vi.fn());
const listExams = vi.hoisted(() => vi.fn());

vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})), queueWrite: vi.fn() }));
vi.mock('@/db/repositories/attempts', () => ({ listFinishedAttemptsPage: listPage }));
vi.mock('@/db/repositories/progress', () => ({ listProgressExams: listExams, getExamProgressStats: vi.fn(), listLatestFinishedScores: vi.fn() }));
vi.mock('@/features/exams/attemptActions', () => ({ readAttemptContent: vi.fn() }));

const { loadWeakSpotsIndex, INDEX_PAGE_SIZE, INDEX_MAX_PAGES } = await import('../actions');
const { ALL_TOPICS, buildTopicOptions, describeChoice, selectWeakSpotsWindow } = await import('../weakSpotsTopicFilter');
const { formatCleanBody, formatScopeLine } = await import('../weakSpotsText');
const { formatFilterAnnouncement } = await import('../weakSpotsFilterText');
const { buildWeakSpots } = await import('../weakSpots');
type IndexedAttempt = import('../weakSpotsTopicFilter').IndexedAttempt;

/** A finished attempt of `examId`, `position` places from the newest. Exam ids name their topic (`exam-old` → `topic-old`). */
function attemptOf(examId: string, position: number, topicId: string | null): FinishedAttemptItem {
  return {
    ...buildAttempt({ id: `attempt-${position}`, examId, status: 'finished', finishedAt: 1_000_000 - position }),
    examName: `Exam ${examId}`,
    topicId,
  };
}

const indexEntry = (id: string, topicId: string | null, topicTitle: string | null, finishedAt: number): IndexedAttempt => ({
  attempt: { ...buildAttempt({ id, examId: `exam-${topicId ?? 'none'}`, status: 'finished', finishedAt }), examName: 'Quiz', topicId },
  topicTitle,
});

beforeEach(() => {
  vi.clearAllMocks();
  listPage.mockImplementation(async (_database: unknown, page: { limit: number; offset: number }) => store.attempts.slice(page.offset, page.offset + page.limit));
});

describe('the 2,000-attempt cap of the index (accepted limit)', () => {
  beforeEach(() => {
    // 2,150 finished attempts, newest first: the newest 2,000 alternate between Algebra and Geometry, and
    // History was only worked on before that, so all of its 150 attempts sit past the cap.
    store.attempts = Array.from({ length: 2_150 }, (_, position) => {
      if (position >= 2_000) return attemptOf('exam-old', position, 'topic-old');
      return position % 2 === 0 ? attemptOf('exam-a', position, 'topic-a') : attemptOf('exam-g', position, 'topic-g');
    });
    listExams.mockResolvedValue([
      { examId: 'exam-a', name: 'A', topicTitle: 'Algebra', tries: 1000, bestFraction: null },
      { examId: 'exam-g', name: 'G', topicTitle: 'Geometry', tries: 1000, bestFraction: null },
      { examId: 'exam-old', name: 'Old', topicTitle: 'History', tries: 150, bestFraction: null },
    ]);
  });

  it('reads exactly 10 pages of 200 and stops, even though more attempts exist', async () => {
    const index = await loadWeakSpotsIndex(new AbortController().signal);
    expect(listPage).toHaveBeenCalledTimes(INDEX_MAX_PAGES);
    expect(listPage.mock.calls.at(-1)?.[1]).toEqual({ limit: INDEX_PAGE_SIZE, offset: 1_800 });
    expect(index).toHaveLength(2_000);
  });

  it('leaves a topic whose only attempts are older than the newest 2,000 out of the menu', async () => {
    const options = buildTopicOptions(await loadWeakSpotsIndex(new AbortController().signal));
    expect(options.topics.map((topic) => topic.title)).toEqual(['Algebra', 'Geometry']);
    expect(options.topics.some((topic) => topic.topicId === 'topic-old')).toBe(false);
  });

  it('counts only the newest 2,000 under All topics and per topic, and the counts add up', async () => {
    const options = buildTopicOptions(await loadWeakSpotsIndex(new AbortController().signal));
    expect(options.allCount).toBe(2_000);
    expect(options.topics.map((topic) => topic.attemptCount)).toEqual([1_000, 1_000]);
  });

  it('keeps the windows right past the cap: newest 30 of everything, and of each listed topic', async () => {
    const index = await loadWeakSpotsIndex(new AbortController().signal);
    expect(selectWeakSpotsWindow(index, ALL_TOPICS).map((entry) => entry.attempt.id)).toEqual(Array.from({ length: 30 }, (_, position) => `attempt-${position}`));
    const geometry = selectWeakSpotsWindow(index, 'topic-g');
    expect(geometry).toHaveLength(30);
    expect(geometry[0].attempt.id).toBe('attempt-1');
    expect(geometry.at(-1)?.attempt.id).toBe('attempt-59');
  });

  it('reads one page only for a typical student (fewer than 200 attempts)', async () => {
    store.attempts = store.attempts.slice(0, 120);
    const index = await loadWeakSpotsIndex(new AbortController().signal);
    expect(listPage).toHaveBeenCalledTimes(1);
    expect(index).toHaveLength(120);
  });
});

describe('the window of a topic, picked in memory from the whole index (D4)', () => {
  /** 40 newer attempts of Algebra, then `count` of Biology, then 5 of a deleted topic: Biology lives past position 30 of All. */
  const indexWithBiology = (count: number): IndexedAttempt[] => {
    const entries: IndexedAttempt[] = [];
    let at = 10_000;
    for (let index = 0; index < 40; index += 1) entries.push(indexEntry(`alg-${index}`, 't-alg', 'Algebra', (at -= 1)));
    for (let index = 0; index < count; index += 1) entries.push(indexEntry(`bio-${index}`, 't-bio', 'Biology', (at -= 1)));
    for (let index = 0; index < 5; index += 1) entries.push(indexEntry(`gone-${index}`, null, null, (at -= 1)));
    return entries;
  };

  it.each([
    { count: 29, size: 29, scope: 'From Biology · 29 attempts', announce: 'Weak spots from Biology, 29 attempts', clean: 'You have not missed a question in your 29 attempts in Biology.' },
    { count: 30, size: 30, scope: 'From Biology · last 30 attempts', announce: 'Weak spots from Biology, last 30 attempts', clean: 'You have not missed a question in your last 30 attempts in Biology.' },
    { count: 31, size: 30, scope: 'From Biology · last 30 attempts', announce: 'Weak spots from Biology, last 30 attempts', clean: 'You have not missed a question in your last 30 attempts in Biology.' },
  ])('with $count attempts takes the newest $size, and the words match', ({ count, size, scope, announce, clean }) => {
    const index = indexWithBiology(count);
    const window = selectWeakSpotsWindow(index, 't-bio');
    expect(window).toHaveLength(size);
    expect(window.map((entry) => entry.attempt.id)).toEqual(Array.from({ length: size }, (_, position) => `bio-${position}`));
    expect(window.every((entry) => entry.attempt.topicId === 't-bio')).toBe(true);

    const chosen = describeChoice(buildTopicOptions(index), 't-bio');
    expect(chosen).toEqual({ title: 'Biology', attemptCount: count });
    expect(formatScopeLine(chosen.attemptCount, chosen.title)).toBe(scope);
    expect(formatFilterAnnouncement(chosen.attemptCount, chosen.title)).toBe(announce);
    expect(formatCleanBody(window.length, chosen.title)).toBe(clean);
  });

  it('leaves out the oldest attempt of a topic with 31, never a newer one', () => {
    const window = selectWeakSpotsWindow(indexWithBiology(31), 't-bio');
    expect(window.map((entry) => entry.attempt.id)).not.toContain('bio-30');
  });

  it('says "1 attempt" and "only attempt" for a topic with exactly one', () => {
    const index = indexWithBiology(1);
    const chosen = describeChoice(buildTopicOptions(index), 't-bio');
    expect(selectWeakSpotsWindow(index, 't-bio')).toHaveLength(1);
    expect(formatScopeLine(chosen.attemptCount, chosen.title)).toBe('From Biology · 1 attempt');
    expect(formatFilterAnnouncement(chosen.attemptCount, chosen.title)).toBe('Weak spots from Biology, 1 attempt');
    expect(formatCleanBody(1, chosen.title)).toBe('You have not missed a question in your only attempt in Biology.');
  });

  it('gives All topics the newest 30 regardless of topic, so a topic deep in the index is not in it', () => {
    const window = selectWeakSpotsWindow(indexWithBiology(31), ALL_TOPICS);
    expect(window).toHaveLength(30);
    expect(window.every((entry) => entry.attempt.topicId === 't-alg')).toBe(true);
  });
});

describe('attempts of deleted topics (AC1, D6)', () => {
  const wrong: ItemSpec = { text: 'Capital of Ilocos Norte?', outcome: 'wrong' };
  const right: ItemSpec = { text: 'Señor or señora?', outcome: 'right' };
  // Newest first: two attempts whose topic was deleted (one with a null topic, one whose topic no longer has a
  // title), then one each of Algebra and Niño topic 🌱.
  const contents = [
    buildContent({ id: 'gone-1', examId: 'exam-x', topicId: null, finishedAt: 50, items: [wrong, wrong] }),
    buildContent({ id: 'gone-2', examId: 'exam-y', topicId: 't-orphan', topicTitle: null, finishedAt: 40, items: [wrong] }),
    buildContent({ id: 'alg-1', examId: 'exam-a', topicId: 't-alg', topicTitle: 'Algebra', finishedAt: 30, items: [right, wrong] }),
    buildContent({ id: 'nino-1', examId: 'exam-n', topicId: 't-nino', topicTitle: 'Niño topic 🌱', finishedAt: 20, items: [right] }),
  ];
  const index: IndexedAttempt[] = contents.map(({ attempt, topicTitle }) => ({ attempt, topicTitle }));
  const contentOf = (window: IndexedAttempt[]) => contents.filter((content) => window.some((entry) => entry.attempt.id === content.attempt.id));

  it('counts them under All topics, lists no row for them, so the topic rows add up to less', () => {
    const options = buildTopicOptions(index);
    expect(options.allCount).toBe(4);
    expect(options.topics.map((topic) => [topic.title, topic.attemptCount])).toEqual([
      ['Algebra', 1],
      ['Niño topic 🌱', 1],
    ]);
    expect(options.topics.reduce((sum, topic) => sum + topic.attemptCount, 0)).toBeLessThan(options.allCount);
  });

  it('keeps their misses in the All view: types and most missed count them, the topic trends do not', () => {
    const weakSpots = buildWeakSpots(contentOf(selectWeakSpotsWindow(index, ALL_TOPICS)));
    expect(weakSpots.attemptCount).toBe(4);
    expect(weakSpots.missedItemCount).toBe(4);
    expect(weakSpots.topics.map((trend) => trend.title).sort()).toEqual(['Algebra', 'Niño topic 🌱']);
    expect(weakSpots.mostMissed.some((question) => question.examName === 'Quiz 1')).toBe(true);
  });

  it('keeps them out of every topic window, even the one whose id they still carry', () => {
    expect(selectWeakSpotsWindow(index, 't-orphan')).toEqual([]);
    const algebra = buildWeakSpots(contentOf(selectWeakSpotsWindow(index, 't-alg')));
    expect([algebra.attemptCount, algebra.missedItemCount]).toEqual([1, 1]);
  });

  it('names a topic with ñ and an emoji as written in the scope line and the menu count', () => {
    const chosen = describeChoice(buildTopicOptions(index), 't-nino');
    expect(formatScopeLine(chosen.attemptCount, chosen.title)).toBe('From Niño topic 🌱 · 1 attempt');
  });
});
