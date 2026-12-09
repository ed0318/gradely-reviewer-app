import { describe, expect, it } from 'vitest';
import { buildContent } from './weakSpotsFixtures';
import { WEAK_SPOTS_WINDOW } from '../weakSpots';
import { ALL_TOPICS, buildTopicOptions, describeChoice, isChoiceAvailable, selectWeakSpotsWindow, type IndexedAttempt } from '../weakSpotsTopicFilter';

const entry = (id: string, topicId: string | null, finishedAt: number, topicTitle: string | null | undefined = undefined): IndexedAttempt => {
  const { attempt, topicTitle: title } = buildContent({ id, topicId, topicTitle, finishedAt, items: [] });
  return { attempt, topicTitle: title };
};
/** Newest first, as the database hands it over. */
const newestFirst = (entries: IndexedAttempt[]) => [...entries].sort((a, b) => (b.attempt.finishedAt ?? 0) - (a.attempt.finishedAt ?? 0));
const manyOf = (topicId: string, count: number, from = 0) => Array.from({ length: count }, (_, number) => entry(`${topicId}-${from + number}`, topicId, 1000 + from + number, `Title ${topicId}`));

describe('buildTopicOptions', () => {
  it('has only All topics, with 0, when nothing was finished', () => {
    expect(buildTopicOptions([])).toEqual({ allCount: 0, topics: [] });
  });

  it('lists one topic with its attempt count', () => {
    expect(buildTopicOptions([entry('a', 't1', 5), entry('b', 't1', 4)])).toEqual({ allCount: 2, topics: [{ topicId: 't1', title: 'Algebra basics', attemptCount: 2 }] });
  });

  it('orders many topics by their newest attempt, newest first', () => {
    const index = newestFirst([entry('a', 'old', 1, 'Old'), entry('b', 'new', 9, 'New'), entry('c', 'mid', 5, 'Mid'), entry('d', 'old', 2, 'Old')]);
    expect(buildTopicOptions(index).topics.map((topic) => [topic.title, topic.attemptCount])).toEqual([
      ['New', 1],
      ['Mid', 1],
      ['Old', 2],
    ]);
  });

  it('counts an attempt of a deleted topic under All topics only', () => {
    const options = buildTopicOptions([entry('a', null, 3), entry('b', 't1', 2)]);
    expect(options.allCount).toBe(2);
    expect(options.topics.map((topic) => topic.topicId)).toEqual(['t1']);
  });

  it('leaves out a topic whose exam has no title, but still counts the attempt under All topics', () => {
    const options = buildTopicOptions([entry('a', 't1', 3, null)]);
    expect(options).toEqual({ allCount: 1, topics: [] });
  });

  it('lists two topics with the same title, each with its own count', () => {
    const options = buildTopicOptions(newestFirst([entry('a', 't1', 5, 'Same'), entry('b', 't2', 4, 'Same'), entry('c', 't2', 3, 'Same')]));
    expect(options.topics).toEqual([
      { topicId: 't1', title: 'Same', attemptCount: 1 },
      { topicId: 't2', title: 'Same', attemptCount: 2 },
    ]);
  });

  it('breaks a tie on the same finish time by title, then by id', () => {
    const options = buildTopicOptions([entry('a', 'tz', 5, 'Zoology'), entry('b', 'tb', 5, 'Biology'), entry('c', 'ta', 5, 'Biology')]);
    expect(options.topics.map((topic) => topic.topicId)).toEqual(['ta', 'tb', 'tz']);
  });
});

describe('selectWeakSpotsWindow', () => {
  it('takes the newest 30 of everything at All topics', () => {
    const index = newestFirst([...manyOf('t1', 25), ...manyOf('t2', 25, 100)]);
    const window = selectWeakSpotsWindow(index, ALL_TOPICS);
    expect(window).toHaveLength(WEAK_SPOTS_WINDOW);
    expect(window[0]).toBe(index[0]);
  });

  it('takes the newest 30 of the chosen topic only, in index order', () => {
    const index = newestFirst([...manyOf('t1', 40), ...manyOf('t2', 10, 100)]);
    const window = selectWeakSpotsWindow(index, 't1');
    expect(window).toHaveLength(WEAK_SPOTS_WINDOW);
    expect(window.every((item) => item.attempt.topicId === 't1')).toBe(true);
    expect(window[0].attempt.id).toBe('t1-39');
    expect(window[WEAK_SPOTS_WINDOW - 1].attempt.id).toBe('t1-10');
  });

  it('takes all of them when the topic has fewer than 30, and none for a topic that has none', () => {
    const index = newestFirst([...manyOf('t1', 4), ...manyOf('t2', 40, 100)]);
    expect(selectWeakSpotsWindow(index, 't1')).toHaveLength(4);
    expect(selectWeakSpotsWindow(index, 'gone')).toEqual([]);
  });

  it('never puts the attempts of a deleted topic in a topic window, but does at All topics', () => {
    const index = [entry('a', null, 3), entry('b', 't1', 2)];
    expect(selectWeakSpotsWindow(index, 't1').map((item) => item.attempt.id)).toEqual(['b']);
    expect(selectWeakSpotsWindow(index, ALL_TOPICS)).toHaveLength(2);
  });
});

describe('isChoiceAvailable and describeChoice', () => {
  const options = buildTopicOptions([entry('a', 't1', 3, 'Geometry'), entry('b', 't1', 2, 'Geometry'), entry('c', null, 1)]);

  it('keeps All topics available even with no attempts', () => {
    expect(isChoiceAvailable({ allCount: 0, topics: [] }, ALL_TOPICS)).toBe(true);
  });

  it('is available for a topic in the menu and not for one that is gone', () => {
    expect(isChoiceAvailable(options, 't1')).toBe(true);
    expect(isChoiceAvailable(options, 't9')).toBe(false);
  });

  it('says what a choice covers', () => {
    expect(describeChoice(options, ALL_TOPICS)).toEqual({ title: null, attemptCount: 3 });
    expect(describeChoice(options, 't1')).toEqual({ title: 'Geometry', attemptCount: 2 });
  });
});
