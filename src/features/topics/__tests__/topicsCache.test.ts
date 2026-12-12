import { describe, expect, it } from 'vitest';
import type { TopicListItem } from '@/db/records';
import { buildTopic } from '@/db/testing/fixtures';
import { STALE } from '@/lib/query/queryKeys';
import { headerSavedInSummary, topicAddedToFeed, topicRemovedFromFeed, topicRenamedInFeed, type TopicsFeed } from '../cache';


const item = (id: string, updatedAt = 100): TopicListItem => ({ id, title: `Topic ${id}`, subjectLabel: null, updatedAt, questionCount: 4 });
const HOME: TopicsFeed = { rows: [item('a'), item('b'), item('c')], hasMore: true };
const TAB: TopicsFeed = { rows: [item('a'), item('b'), item('c'), item('d'), item('e')], hasMore: false };
const ids = (feed: TopicsFeed | typeof STALE) => (feed === STALE ? STALE : feed.rows.map((row) => row.id));
const HOME_KEY = ['topics', 'list', { pageSize: 3 }] as const;
const TAB_KEY = ['topics', 'list', { pageSize: 100_000 }] as const;

describe('topic list updaters (the same change in feeds of different page sizes, G6)', () => {
  it('a new topic goes first in each feed and leaves hasMore alone', () => {
    const added = { ...item('new', 900), questionCount: 0 };
    expect(ids(topicAddedToFeed(added)(HOME, HOME_KEY))).toEqual(['new', 'a', 'b', 'c']);
    expect(ids(topicAddedToFeed(added)(TAB, TAB_KEY))).toEqual(['new', 'a', 'b', 'c', 'd', 'e']);
    expect(topicAddedToFeed(added)(HOME, HOME_KEY)).toMatchObject({ hasMore: true });
    expect(topicAddedToFeed(added)(TAB, TAB_KEY)).toMatchObject({ hasMore: false });
  });

  it('a renamed topic moves to the top with its new name and time, keeping its question count', () => {
    const header = { title: 'Algebra ñ', subjectLabel: 'Math', generalDirections: '' };
    const home = topicRenamedInFeed('c', header, 900)(HOME, HOME_KEY) as TopicsFeed;
    expect(ids(home)).toEqual(['c', 'a', 'b']);
    expect(home.rows[0]).toEqual({ id: 'c', title: 'Algebra ñ', subjectLabel: 'Math', updatedAt: 900, questionCount: 4 });
    expect(ids(topicRenamedInFeed('d', header, 900)(TAB, TAB_KEY))).toEqual(['d', 'a', 'b', 'c', 'e']);
  });

  it('a renamed topic a feed never held cannot be shown (its count is unknown): the feed is read again', () => {
    expect(topicRenamedInFeed('d', { title: 'x', subjectLabel: null, generalDirections: '' }, 900)(HOME, HOME_KEY)).toBe(STALE);
  });

  it('a deleted topic leaves the feeds that held it, and the others are the same object', () => {
    expect(ids(topicRemovedFromFeed('b')(HOME, HOME_KEY))).toEqual(['a', 'c']);
    expect(ids(topicRemovedFromFeed('b')(TAB, TAB_KEY))).toEqual(['a', 'c', 'd', 'e']);
    expect(topicRemovedFromFeed('d')(HOME, HOME_KEY)).toBe(HOME);
  });
});

describe('headerSavedInSummary', () => {
  const held = { topic: buildTopic({ id: 't1', title: 'Old', updatedAt: 10 }), examCount: 2 };
  const header = { title: 'New', subjectLabel: 'Math', generalDirections: 'Choose.' };

  it('puts the header and the time into the topic and keeps the exam count', () => {
    expect(headerSavedInSummary(header, 50)(held, HOME_KEY)).toMatchObject({ topic: { id: 't1', title: 'New', subjectLabel: 'Math', generalDirections: 'Choose.', updatedAt: 50 }, examCount: 2 });
  });

  it('a second application, with only the header, changes nothing', () => {
    const first = headerSavedInSummary(header, 50)(held, HOME_KEY) as typeof held;
    expect(headerSavedInSummary(header)(first, HOME_KEY)).toBe(first);
  });

  it('a topic that is gone stays gone', () => {
    const gone = { topic: null, examCount: 0 };
    expect(headerSavedInSummary(header, 50)(gone, HOME_KEY)).toBe(gone);
  });
});
