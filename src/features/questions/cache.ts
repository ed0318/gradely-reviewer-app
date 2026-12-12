import { QUESTION_TYPES, type QuestionType, type TopicQuestion } from '@/db/records';
import type { NumberedQuestion, QuestionCounts } from '@/db/repositories/questionList';
import type { QuestionPlace } from '@/db/repositories/questionOrder';
import { STALE, type QueryKey, type Updater } from '@/lib/query/queryKeys';
import type { QuestionDetailRead, QuestionFeed, QuestionListParams } from './queries';
import { addToCount, canRestoreAmongLoaded, insertRowAndRenumber, removeRowAndRenumber } from './questionListRows';

/**
 * A saved question put into the lists and editor that are held, so a save is not followed by reading them back
 * (see `updateQueryData`). Pure functions of what is held and what was saved; the database is not asked.
 *
 * Applied to the `['questions', 'list']` prefix, so each one reads its topic and search from the key it is
 * handed. A feed of another topic is left as it is. A feed narrowed by a search cannot say whether a row it never
 * held matches, so where that matters the answer is `STALE`: the feed is read again.
 */

const paramsOf = (key: QueryKey): QuestionListParams | undefined => key[2] as QuestionListParams | undefined;
const isSearching = (params: QuestionListParams) => params.search.trim() !== '';

/** Shows a feed's rows, counts and size at one glance: a page read for rows that have since moved no longer fits when this differs. */
export const describeFeedShape = (feed: QuestionFeed): string => `${feed.rows.length}|${feed.totalCount}|${QUESTION_TYPES.map((type) => feed.counts[type]).join(',')}`;

/** A page the screen asked for lands only if the rows it was asked for are still the rows held (a delete, an Undo or an add since moves every later row). */
export const pageAppendedToFeed =
  (shape: string, page: NumberedQuestion[], pageSize: number, onAppended: (appended: QuestionFeed) => void): Updater<QuestionFeed> =>
  (feed) => {
    if (describeFeedShape(feed) !== shape) return feed;
    const appended = { ...feed, rows: [...feed.rows, ...page], hasMore: page.length === pageSize };
    onAppended(appended);
    return appended;
  };

/** The number a new question of `type` gets at the end of its section: everything in the sections before it and its own, plus one. */
function numberAtSectionEnd(counts: QuestionCounts, type: QuestionType): number {
  return QUESTION_TYPES.slice(0, QUESTION_TYPES.indexOf(type) + 1).reduce((sum, each) => sum + counts[each], 0) + 1;
}

/** A question put in its place among the rows held, or left for the next page when its place is past them. */
function placed(feed: QuestionFeed, restored: NumberedQuestion): QuestionFeed {
  const isLoaded = canRestoreAmongLoaded(feed.rows, restored.number, feed.hasMore);
  return {
    rows: isLoaded ? insertRowAndRenumber(feed.rows, restored) : feed.rows,
    counts: addToCount(feed.counts, restored.question.type, 1),
    totalCount: feed.totalCount + 1,
    hasMore: isLoaded ? feed.hasMore : true,
  };
}

/** A new question at the end of its section. */
export const questionAddedToFeed =
  (added: TopicQuestion): Updater<QuestionFeed> =>
  (feed, key) => {
    const params = paramsOf(key);
    if (!params || params.topicId !== added.topicId) return feed;
    if (isSearching(params)) return STALE;
    return placed(feed, { question: added, number: numberAtSectionEnd(feed.counts, added.type) });
  };

/** Undo: the question back in the place it had (its number is the one it showed when it was deleted). */
export const questionRestoredToFeed =
  (restored: NumberedQuestion): Updater<QuestionFeed> =>
  (feed, key) => (paramsOf(key)?.topicId === restored.question.topicId ? placed(feed, restored) : feed);

/** A deleted question leaves the rows and the counts; the rows after it are renumbered. */
export const questionRemovedFromFeed =
  (removed: TopicQuestion): Updater<QuestionFeed> =>
  (feed, key) => {
    const params = paramsOf(key);
    if (!params || params.topicId !== removed.topicId) return feed;
    // Under a search only the database can say whether a row the feed never held was one of its matches.
    if (isSearching(params) && !feed.rows.some((row) => row.question.id === removed.id)) return STALE;
    return {
      ...feed,
      rows: removeRowAndRenumber(feed.rows, removed.id),
      counts: addToCount(feed.counts, removed.type, -1),
      totalCount: Math.max(0, feed.totalCount - 1),
    };
  };

/**
 * A saved question. Same type: its row is replaced where it stands. A new type: it leaves its section and goes to the
 * end of the new one, which renumbers the rows between. A feed that never held it cannot say what its old type was, and
 * a feed under a search cannot say whether the new wording still matches: both are read again.
 */
export const questionSavedInFeed =
  (saved: TopicQuestion): Updater<QuestionFeed> =>
  (feed, key) => {
    const params = paramsOf(key);
    if (!params || params.topicId !== saved.topicId) return feed;
    const at = feed.rows.findIndex((row) => row.question.id === saved.id);
    if (isSearching(params) || at < 0) return STALE;
    const held = feed.rows[at];
    if (held.question === saved) return feed;
    if (held.question.type === saved.type) return { ...feed, rows: feed.rows.map((row, index) => (index === at ? { question: saved, number: row.number } : row)) };
    const without: QuestionFeed = {
      ...feed,
      rows: removeRowAndRenumber(feed.rows, saved.id),
      counts: addToCount(feed.counts, held.question.type, -1),
      totalCount: feed.totalCount - 1,
    };
    return placed(without, { question: saved, number: numberAtSectionEnd(without.counts, saved.type) });
  };

/** A question moved one place within its section: it and its neighbour swap places. */
export const questionMovedInFeed =
  (questionId: string, direction: -1 | 1): Updater<QuestionFeed> =>
  (feed, key) => {
    const params = paramsOf(key);
    const at = feed.rows.findIndex((row) => row.question.id === questionId);
    if (!params || isSearching(params) || at < 0) return STALE;
    const [moved, neighbour] = [feed.rows[at], feed.rows[at + direction]];
    // A neighbour past the rows held, or in another section, is not something the feed can swap.
    if (!neighbour || neighbour.question.type !== moved.question.type) return STALE;
    const rows = feed.rows.slice();
    rows[at] = { question: { ...neighbour.question, sortingOrder: moved.question.sortingOrder }, number: moved.number };
    rows[at + direction] = { question: { ...moved.question, sortingOrder: neighbour.question.sortingOrder }, number: neighbour.number };
    return { ...feed, rows };
  };

/** The editor's copy of a question after it was saved. */
export const questionSavedInDetail =
  (saved: TopicQuestion): Updater<QuestionDetailRead> =>
  (held) => (held.question?.id === saved.id && held.question !== saved ? { ...held, question: saved } : held);

/** Where the editor's question sits after a move or a change of type. */
export const placeKnownInDetail =
  (place: QuestionPlace | null): Updater<QuestionDetailRead> =>
  (held) => (place && (held.place?.number !== place.number || held.place.indexInSection !== place.indexInSection || held.place.sectionSize !== place.sectionSize) ? { ...held, place } : held);
