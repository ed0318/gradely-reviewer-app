import type { ListSort } from '@/components/SearchSortControls';
import type { TopicListItem } from '@/db/records';
import { normalizeForSearch } from '@/lib/searchText';

/** The topics whose name has `searchTerm` in it (any case), by when they were last edited. Pure: the list is already on the screen. */
export function arrangeTopics(topics: readonly TopicListItem[], searchTerm: string, sort: ListSort): TopicListItem[] {
  const needle = normalizeForSearch(searchTerm);
  const matching = needle === '' ? [...topics] : topics.filter((topic) => normalizeForSearch(topic.title).includes(needle));
  const direction = sort === 'newest' ? -1 : 1;
  // The id settles a tie, so two topics saved in the same millisecond never swap places.
  return matching.sort((a, b) => direction * (a.updatedAt - b.updatedAt) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** "12 topics", "1 topic", or "3 of 12 topics" while a search narrows the list. */
export function describeTopicCount(shown: number, total: number): string {
  const noun = total === 1 ? 'topic' : 'topics';
  return shown === total ? `${total} ${noun}` : `${shown} of ${total} ${noun}`;
}

/** Under the Topics list when more rows failed to load and the ones held stay up. Same wording as the Exams footer; the app writes "could not", not "couldn't". */
export const TOPICS_MORE_ERROR = 'Could not read the rest of your topics';
export const TOPICS_MORE_RETRY = 'Try again';
