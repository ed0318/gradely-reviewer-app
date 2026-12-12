import { describe, expect, it } from 'vitest';
import type { AttemptContent } from '../weakSpots';
import { buildContent, type ItemSpec } from './weakSpotsFixtures';
import { menuOf, windowOf } from './weakSpotsReadFakes';
import { buildTopicOptions, describeChoice } from '../weakSpotsTopicFilter';
import { formatCleanBody, formatScopeLine } from '../weakSpotsText';
import { formatFilterAnnouncement } from '../weakSpotsFilterText';
import { buildWeakSpots } from '../weakSpots';

/**
 * QA for the Weak spots topic filter's data (spec reviewer-weak-spots-topic-filter.md, AC1, AC2, D3 to D6): the
 * window a topic gets when it has 29, 30 or 31 attempts spread deep among the others, and the attempts of deleted
 * topics, which count under All topics only. The reads are the in-memory fakes of `weakSpotsReadFakes.ts`, which answer the
 * way `weakSpotsReads.ts` does (the SQL itself, uncapped, is tested on a real database in weakSpotsNarrowReads.test.ts).
 */

const optionsOf = (contents: readonly AttemptContent[]) => buildTopicOptions(menuOf(contents));

const entryOf = (id: string, topicId: string | null, topicTitle: string | null, finishedAt: number) => buildContent({ id, topicId, topicTitle, finishedAt, items: [] });

describe('the window of a topic, whatever its depth among the attempts (D4)', () => {
  /** 40 newer attempts of Algebra, then `count` of Biology, then 5 of a deleted topic: Biology lives past position 30 of All. */
  const indexWithBiology = (count: number): AttemptContent[] => {
    const entries: AttemptContent[] = [];
    let at = 10_000;
    for (let index = 0; index < 40; index += 1) entries.push(entryOf(`alg-${index}`, 't-alg', 'Algebra', (at -= 1)));
    for (let index = 0; index < count; index += 1) entries.push(entryOf(`bio-${index}`, 't-bio', 'Biology', (at -= 1)));
    for (let index = 0; index < 5; index += 1) entries.push(entryOf(`gone-${index}`, null, null, (at -= 1)));
    return entries;
  };

  it.each([
    { count: 29, size: 29, scope: 'From Biology · 29 attempts', announce: 'Weak spots from Biology, 29 attempts', clean: 'You have not missed a question in your 29 attempts in Biology.' },
    { count: 30, size: 30, scope: 'From Biology · last 30 attempts', announce: 'Weak spots from Biology, last 30 attempts', clean: 'You have not missed a question in your last 30 attempts in Biology.' },
    { count: 31, size: 30, scope: 'From Biology · last 30 attempts', announce: 'Weak spots from Biology, last 30 attempts', clean: 'You have not missed a question in your last 30 attempts in Biology.' },
  ])('with $count attempts takes the newest $size, and the words match', ({ count, size, scope, announce, clean }) => {
    const index = indexWithBiology(count);
    const window = windowOf(index, 't-bio');
    expect(window).toHaveLength(size);
    expect(window.map((entry) => entry.id)).toEqual(Array.from({ length: size }, (_, position) => `bio-${position}`));
    expect(window.every((entry) => entry.topicId === 't-bio')).toBe(true);

    const chosen = describeChoice(optionsOf(index), 't-bio');
    expect(chosen).toEqual({ title: 'Biology', attemptCount: count });
    expect(formatScopeLine(chosen.attemptCount, chosen.title)).toBe(scope);
    expect(formatFilterAnnouncement(chosen.attemptCount, chosen.title)).toBe(announce);
    expect(formatCleanBody(window.length, chosen.title)).toBe(clean);
  });

  it('leaves out the oldest attempt of a topic with 31, never a newer one', () => {
    const window = windowOf(indexWithBiology(31), 't-bio');
    expect(window.map((entry) => entry.id)).not.toContain('bio-30');
  });

  it('says "1 attempt" and "only attempt" for a topic with exactly one', () => {
    const index = indexWithBiology(1);
    const chosen = describeChoice(optionsOf(index), 't-bio');
    expect(windowOf(index, 't-bio')).toHaveLength(1);
    expect(formatScopeLine(chosen.attemptCount, chosen.title)).toBe('From Biology · 1 attempt');
    expect(formatFilterAnnouncement(chosen.attemptCount, chosen.title)).toBe('Weak spots from Biology, 1 attempt');
    expect(formatCleanBody(1, chosen.title)).toBe('You have not missed a question in your only attempt in Biology.');
  });

  it('gives All topics the newest 30 regardless of topic, so a topic deep in the index is not in it', () => {
    const window = windowOf(indexWithBiology(31), null);
    expect(window).toHaveLength(30);
    expect(window.every((entry) => entry.topicId === 't-alg')).toBe(true);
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
  const contentOf = (window: ReturnType<typeof windowOf>) => contents.filter((content) => window.some((entry) => entry.id === content.attempt.id));

  it('counts them under All topics, lists no row for them, so the topic rows add up to less', () => {
    const options = optionsOf(contents);
    expect(options.allCount).toBe(4);
    expect(options.topics.map((topic) => [topic.title, topic.attemptCount])).toEqual([
      ['Algebra', 1],
      ['Niño topic 🌱', 1],
    ]);
    expect(options.topics.reduce((sum, topic) => sum + topic.attemptCount, 0)).toBeLessThan(options.allCount);
  });

  it('keeps their misses in the All view: types and most missed count them, the topic trends do not', () => {
    const weakSpots = buildWeakSpots(contentOf(windowOf(contents, null)));
    expect(weakSpots.attemptCount).toBe(4);
    expect(weakSpots.missedItemCount).toBe(4);
    expect(weakSpots.topics.map((trend) => trend.title).sort()).toEqual(['Algebra', 'Niño topic 🌱']);
    expect(weakSpots.mostMissed.some((question) => question.examName === 'Quiz 1')).toBe(true);
  });

  it('keeps them out of every topic window, even the one whose id they still carry', () => {
    expect(windowOf(contents, 't-orphan')).toEqual([]);
    const algebra = buildWeakSpots(contentOf(windowOf(contents, 't-alg')));
    expect([algebra.attemptCount, algebra.missedItemCount]).toEqual([1, 1]);
  });

  it('names a topic with ñ and an emoji as written in the scope line and the menu count', () => {
    const chosen = describeChoice(optionsOf(contents), 't-nino');
    expect(formatScopeLine(chosen.attemptCount, chosen.title)).toBe('From Niño topic 🌱 · 1 attempt');
  });
});
