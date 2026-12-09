import { WEAK_SPOTS_WINDOW } from './weakSpots';

/** The words of the Weak spots topic filter, from docs/specs/reviewer-weak-spots-topic-filter.md (Strings). Pure, so they are tested. */

export const ALL_TOPICS_LABEL = 'All topics';

/** The field's label, also the panel head. Literal capitals, as gradely-app passes its labels. */
export const TOPIC_FIELD_LABEL = 'TOPIC';
export const TOPIC_FIELD_SEARCH = 'Search topics';
export const TOPIC_FIELD_EMPTY = 'No topic matches that.';

/** "1 attempt", "30 attempts", "1,250 attempts": the right-hand hint of a row, and the unit of the announcements. */
export const formatTopicCount = (count: number): string => `${count.toLocaleString('en-US')} ${count === 1 ? 'attempt' : 'attempts'}`;

/** Said the moment a choice is made: what the view covers, not "showing", because the numbers are still loading. */
export function formatFilterAnnouncement(attemptCount: number, topicTitle: string | null): string {
  const covered = attemptCount >= WEAK_SPOTS_WINDOW ? `last ${WEAK_SPOTS_WINDOW} attempts` : formatTopicCount(attemptCount);
  return `Weak spots from ${topicTitle ?? 'all your exams'}, ${covered}`;
}

/** The skeleton's label under a filter; at All it is the plain one. */
export const formatLoadingLabel = (topicTitle: string | null): string =>
  topicTitle === null ? 'Loading weak spots' : `Loading weak spots from ${topicTitle}`;

export const UNSCORED_TITLE = 'Nothing scored yet';
export const SHOW_ALL_TOPICS_ACTION = 'Show all topics';

/** Every item is an essay waiting to be marked: marking is what makes them count. */
export function formatUnscoredBody(topicTitle: string | null): string {
  const whose = topicTitle === null ? 'Your attempts have' : `Your attempts in ${topicTitle} have`;
  return `${whose} no scored questions yet. Mark your essay answers and they show up here.`;
}
