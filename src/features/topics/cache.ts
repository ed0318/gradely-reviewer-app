import { STALE, type FeedData, type Updater } from '@/lib/query/queryKeys';
import type { TopicListItem } from '@/db/records';
import type { TopicHeader } from '@/db/repositories/topics';
import type { TopicSummaryRead } from './queries';

/**
 * A saved topic put into the lists and header screens already hold, so a save is not followed by reading it
 * back (see `updateQueryData`). Pure functions of what is held and what was saved; the database is not asked.
 * Applied to the `['topics', 'list']` prefix, so they never depend on a feed's page size: the Home strip and the
 * Topics tab hold the same list with different pages.
 */

export type TopicsFeed = FeedData<TopicListItem>;

const withoutTopic = (rows: TopicListItem[], topicId: string) => rows.filter((row) => row.id !== topicId);

/**
 * A new topic goes first (it is the most recently edited). The feed now holds one row more and `hasMore` is
 * unchanged, so the next page starts after the rows held.
 */
export const topicAddedToFeed =
  (added: TopicListItem): Updater<TopicsFeed> =>
  (feed) => ({ rows: [added, ...withoutTopic(feed.rows, added.id)], hasMore: feed.hasMore });

/**
 * A renamed topic moves to the top with its new name and the time it was saved. A feed that never held it cannot
 * show it: its question count is not known here, so the feed is read again.
 */
export const topicRenamedInFeed =
  (topicId: string, header: TopicHeader, updatedAt: number): Updater<TopicsFeed> =>
  (feed) => {
    const held = feed.rows.find((row) => row.id === topicId);
    if (!held) return STALE;
    const renamed: TopicListItem = { ...held, title: header.title, subjectLabel: header.subjectLabel, updatedAt };
    return { rows: [renamed, ...withoutTopic(feed.rows, topicId)], hasMore: feed.hasMore };
  };

/** A deleted topic leaves every feed that held it. A feed that did not hold it is left as it is. */
export const topicRemovedFromFeed =
  (topicId: string): Updater<TopicsFeed> =>
  (feed) => (feed.rows.some((row) => row.id === topicId) ? { rows: withoutTopic(feed.rows, topicId), hasMore: feed.hasMore } : feed);

/**
 * The header after a rename. `updatedAt` is left alone when it is not given, so the screen's own call (which has only the
 * header) and the save's (which has the time too) can both run and the second changes nothing.
 */
export const headerSavedInSummary =
  (header: TopicHeader, updatedAt?: number): Updater<TopicSummaryRead> =>
  (held) => {
    const topic = held.topic;
    if (!topic) return held;
    const next = { ...topic, ...header, updatedAt: updatedAt ?? topic.updatedAt };
    const isSame = next.title === topic.title && next.subjectLabel === topic.subjectLabel && next.generalDirections === topic.generalDirections && next.updatedAt === topic.updatedAt;
    return isSame ? held : { ...held, topic: next };
  };
