import type { ComboOption } from '@/components/ComboBox';
import { ALL_TOPICS_LABEL, formatTopicCount } from './weakSpotsFilterText';
import { ALL_TOPICS, type TopicFilterOptions } from './weakSpotsTopicFilter';

/** The topic field's options and its search, pure so they are tested. The shared `ComboBox` takes both as they are. */

/** All topics first, then each topic in the order given (newest finished attempt first), each with "{n} attempts" as its hint. */
export function buildTopicComboOptions(options: TopicFilterOptions): ComboOption[] {
  const all = { id: ALL_TOPICS, label: ALL_TOPICS_LABEL, sample: formatTopicCount(options.allCount) };
  const topics = options.topics.map((topic) => ({ id: topic.topicId, label: topic.title, sample: formatTopicCount(topic.attemptCount) }));
  return [all, ...topics];
}

/** Lower case and no accents, so "senor" finds "Señorita". */
const fold = (text: string): string => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** The options whose title holds what was typed (trimmed, case and accent insensitive), in their own order. Nothing typed is every option. */
export function matchTopicOptions(options: readonly ComboOption[], query: string): ComboOption[] {
  const needle = fold(query.trim());
  if (needle === '') return [...options];
  return options.filter((option) => fold(option.label).includes(needle));
}
