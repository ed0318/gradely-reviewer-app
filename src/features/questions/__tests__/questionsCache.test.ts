import { describe, expect, it } from 'vitest';
import type { TopicQuestion } from '@/db/records';
import { STALE } from '@/lib/query/queryKeys';
import { buildTopicRows, countsOf } from '@/features/topics/__tests__/questionFixtures';
import {
  describeFeedShape,
  pageAppendedToFeed,
  placeKnownInDetail,
  questionAddedToFeed,
  questionMovedInFeed,
  questionRemovedFromFeed,
  questionRestoredToFeed,
  questionSavedInDetail,
  questionSavedInFeed,
} from '../cache';
import type { QuestionFeed } from '../queries';

const questionsListKey = (topicId: string, search: string) => ['questions', 'list', { topicId, search }] as const;


const SIZES = { multiple: 3, truefalse: 2, identification: 2, essay: 1 };
const feedOf = (loaded: number, search = ''): QuestionFeed => {
  const all = buildTopicRows(SIZES);
  return { rows: all.slice(0, loaded), hasMore: loaded < all.length, counts: countsOf(SIZES), totalCount: all.length };
};
const KEY = questionsListKey('topic-1', '');
const SEARCHED = questionsListKey('topic-1', 'multiple');
const OTHER_TOPIC = questionsListKey('topic-2', '');
const ids = (feed: QuestionFeed | typeof STALE) => (feed === STALE ? STALE : feed.rows.map((row) => row.question.id));
const numbers = (feed: QuestionFeed | typeof STALE) => (feed === STALE ? STALE : feed.rows.map((row) => row.number));
const blank = (type: 'multiple' | 'essay', id = 'new'): TopicQuestion =>
  type === 'multiple' ? { id, topicId: 'topic-1', question: '', point: 1, sortingOrder: 99, type, choices: [] } : { id, topicId: 'topic-1', question: '', point: 1, sortingOrder: 99, type, answerGuide: null, lines: 3 };

describe('questionAddedToFeed', () => {
  it('goes at the end of its section, renumbers the rows after it and adds one to the count and the topic', () => {
    const next = questionAddedToFeed(blank('multiple'))(feedOf(8), KEY) as QuestionFeed;
    expect(ids(next)).toEqual(['multiple-1', 'multiple-2', 'multiple-3', 'new', 'truefalse-1', 'truefalse-2', 'identification-1', 'identification-2', 'essay-1']);
    expect(numbers(next)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(next.counts.multiple).toBe(4);
    expect(next.totalCount).toBe(9);
  });

  it('past the rows held it is left for the next page, which now has more', () => {
    const next = questionAddedToFeed(blank('essay'))(feedOf(4), KEY) as QuestionFeed;
    expect(ids(next)).toEqual(['multiple-1', 'multiple-2', 'multiple-3', 'truefalse-1']);
    expect(next).toMatchObject({ hasMore: true, totalCount: 9 });
    expect(next.counts.essay).toBe(2);
  });

  it('into an empty topic it is the first row', () => {
    const empty: QuestionFeed = { rows: [], hasMore: false, counts: countsOf({}), totalCount: 0 };
    const next = questionAddedToFeed(blank('multiple'))(empty, KEY) as QuestionFeed;
    expect(numbers(next)).toEqual([1]);
    expect(next.counts.multiple).toBe(1);
  });

  it('is STALE under a search, and leaves a feed of another topic alone', () => {
    expect(questionAddedToFeed(blank('multiple'))(feedOf(8), SEARCHED)).toBe(STALE);
    const feed = feedOf(8);
    expect(questionAddedToFeed(blank('multiple'))(feed, OTHER_TOPIC)).toBe(feed);
  });
});

describe('questionRemovedFromFeed and questionRestoredToFeed', () => {
  it('delete renumbers the rows after it and drops the counts; Undo puts it back in its place', () => {
    const feed = feedOf(8);
    const removed = feed.rows[1];
    const without = questionRemovedFromFeed(removed.question)(feed, KEY) as QuestionFeed;
    expect(numbers(without)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(without.counts.multiple).toBe(2);
    expect(without.totalCount).toBe(7);
    const back = questionRestoredToFeed(removed)(without, KEY) as QuestionFeed;
    expect(ids(back)).toEqual(ids(feed));
    expect(numbers(back)).toEqual(numbers(feed));
    expect(back.counts).toEqual(feed.counts);
  });

  it('a row past the rows held changes the counts only', () => {
    const feed = feedOf(4);
    const far = buildTopicRows(SIZES)[7];
    const next = questionRemovedFromFeed(far.question)(feed, KEY) as QuestionFeed;
    expect(next.rows).toBe(feed.rows);
    expect(next.totalCount).toBe(7);
  });

  it('under a search a row the feed never held is STALE; one it held leaves in place', () => {
    const feed = feedOf(3);
    expect(questionRemovedFromFeed(buildTopicRows(SIZES)[7].question)(feed, SEARCHED)).toBe(STALE);
    expect(ids(questionRemovedFromFeed(feed.rows[0].question)(feed, SEARCHED))).toEqual(['multiple-2', 'multiple-3']);
  });

  it('an Undo whose place is past the rows held is not inserted, and the next page brings it', () => {
    const feed = feedOf(4);
    const next = questionRestoredToFeed({ question: blank('essay', 'q-far'), number: 9 })(feed, KEY) as QuestionFeed;
    expect(next.rows).toBe(feed.rows);
    expect(next).toMatchObject({ hasMore: true, totalCount: 9 });
  });
});

describe('questionSavedInFeed', () => {
  it('the same type: the row is replaced where it stands', () => {
    const feed = feedOf(8);
    const saved = { ...feed.rows[2].question, question: 'Edited ñ' } as TopicQuestion;
    const next = questionSavedInFeed(saved)(feed, KEY) as QuestionFeed;
    expect(next.rows[2]).toEqual({ question: saved, number: 3 });
    expect(next.rows[1]).toBe(feed.rows[1]);
    expect(next.counts).toBe(feed.counts);
  });

  it('a new type: the row leaves its section and goes to the end of the new one, and the numbers between follow', () => {
    const feed = feedOf(8);
    const saved = { ...blank('essay', 'multiple-1'), sortingOrder: 8 } as TopicQuestion;
    const next = questionSavedInFeed(saved)(feed, KEY) as QuestionFeed;
    expect(ids(next)).toEqual(['multiple-2', 'multiple-3', 'truefalse-1', 'truefalse-2', 'identification-1', 'identification-2', 'essay-1', 'multiple-1']);
    expect(numbers(next)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(next.counts).toEqual({ multiple: 2, truefalse: 2, identification: 2, essay: 2 });
    expect(next.totalCount).toBe(8);
  });

  it('is STALE under a search, and for a row the feed never held', () => {
    const feed = feedOf(3);
    expect(questionSavedInFeed(feed.rows[0].question)(feed, SEARCHED)).toBe(STALE);
    expect(questionSavedInFeed(buildTopicRows(SIZES)[7].question)(feed, KEY)).toBe(STALE);
  });
});

describe('questionMovedInFeed', () => {
  it('swaps the row with its neighbour, each place keeping its number and sorting order', () => {
    const feed = feedOf(8);
    const next = questionMovedInFeed('multiple-2', 1)(feed, KEY) as QuestionFeed;
    expect((ids(next) as string[]).slice(0, 3)).toEqual(['multiple-1', 'multiple-3', 'multiple-2']);
    expect(numbers(next)).toEqual(numbers(feed));
    // Each place keeps its sorting order; the questions trade them.
    expect(next.rows[1].question.sortingOrder).toBe(feed.rows[1].question.sortingOrder);
    expect(next.rows[2].question.sortingOrder).toBe(feed.rows[2].question.sortingOrder);
    expect(describeFeedShape(next)).toBe(describeFeedShape(feed));
  });

  it('is STALE under a search, with a neighbour past the rows held, or across a section', () => {
    expect(questionMovedInFeed('multiple-2', 1)(feedOf(8), SEARCHED)).toBe(STALE);
    expect(questionMovedInFeed('multiple-3', 1)(feedOf(3), KEY)).toBe(STALE);
    expect(questionMovedInFeed('multiple-3', 1)(feedOf(8), KEY)).toBe(STALE);
  });
});

describe('pageAppendedToFeed', () => {
  it('adds a page read for the rows held, and says so', () => {
    const feed = feedOf(4);
    let appended = false;
    const next = pageAppendedToFeed(describeFeedShape(feed), buildTopicRows(SIZES).slice(4, 6), 2, () => (appended = true))(feed, KEY) as QuestionFeed;
    expect(appended).toBe(true);
    expect(next.rows).toHaveLength(6);
    expect(next.hasMore).toBe(true);
  });

  it('drops a page read for rows a delete, an Undo or an add has since moved', () => {
    const feed = feedOf(4);
    const shape = describeFeedShape(feed);
    const moved = questionRemovedFromFeed(feed.rows[0].question)(feed, KEY) as QuestionFeed;
    let appended = false;
    const next = pageAppendedToFeed(shape, buildTopicRows(SIZES).slice(4, 6), 2, () => (appended = true))(moved, KEY);
    expect(appended).toBe(false);
    expect(next).toBe(moved);
  });
});

describe('detail updaters', () => {
  const question = buildTopicRows(SIZES)[0].question;
  const held = { question, place: { number: 1, indexInSection: 0, sectionSize: 3 } };

  it('a save replaces the question in the editor; another question or the same object changes nothing', () => {
    const saved = { ...question, question: 'Edited' } as TopicQuestion;
    expect(questionSavedInDetail(saved)(held, KEY)).toEqual({ ...held, question: saved });
    expect(questionSavedInDetail({ ...saved, id: 'other' })(held, KEY)).toBe(held);
    expect(questionSavedInDetail(question)(held, KEY)).toBe(held);
  });

  it('a new place replaces the place, the same place changes nothing, and no place keeps the old one', () => {
    expect(placeKnownInDetail({ number: 2, indexInSection: 1, sectionSize: 3 })(held, KEY)).toEqual({ ...held, place: { number: 2, indexInSection: 1, sectionSize: 3 } });
    expect(placeKnownInDetail({ ...held.place })(held, KEY)).toBe(held);
    expect(placeKnownInDetail(null)(held, KEY)).toBe(held);
  });
});
