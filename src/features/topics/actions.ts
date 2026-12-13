import { queueWrite } from '@/db/client';
import type { TopicListItem } from '@/db/records';
import { deleteTopic, insertTopic, updateTopicHeader } from '@/db/repositories/topics';
import { questionsFlashcardsKey } from '@/features/questions/queries';
import { deleteFlashcardFile } from '@/features/study/studyFiles';
import { createId } from '@/lib/ids';
import { invalidateQueries, invalidateQueriesExcept, updateQueryData } from '@/lib/query/queryInvalidation';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';
import { headerSavedInSummary, topicAddedToFeed, topicRemovedFromFeed, topicRenamedInFeed, type TopicsFeed } from './cache';
import { KEPT_BY_TOPIC_DELETE, KEPT_BY_TOPIC_SAVE, REMOVED_TOPIC_STALE_ROOTS, TOPICS_EXAM_CHOICE_PREFIX, TOPICS_LIST_PREFIX, topicSummaryKey, type TopicSummaryRead } from './queries';
import { toTopicHeader, type TopicHeaderInput } from './topicHeader';
import { TOPICS_SIGNAL_ROOTS } from './topicsChangeSignal';
import { logAction } from '@/devLog/actionLog';
import { serverNow } from '@/lib/serverClock';

/** Makes a topic on the phone: free and offline. Returns its id. It goes to the top of every list held; what else it touches is marked stale. */
export async function createTopic(input: TopicHeaderInput, now: number = serverNow()): Promise<string> {
  logAction('Topic › Create');
  const id = createId();
  const header = toTopicHeader(input);
  await queueWrite((database) => insertTopic(database, { id, ...header, source: 'own', sourceRef: null, createdAt: now, updatedAt: now }));
  const added: TopicListItem = { id, title: header.title, subjectLabel: header.subjectLabel, updatedAt: now, questionCount: 0 };
  updateQueryData<TopicsFeed>(TOPICS_LIST_PREFIX, topicAddedToFeed(added));
  // The tour's Done ticks and the exam picker count topics; the lists were just updated.
  invalidateQueriesExcept(KEPT_BY_TOPIC_SAVE, TOPICS_SIGNAL_ROOTS);
  return id;
}

/** Saves the title, subject and general directions. False when the topic is gone. */
export async function renameTopic(topicId: string, input: TopicHeaderInput, now: number = serverNow()): Promise<boolean> {
  logAction('Topic › Edit');
  const header = toTopicHeader(input);
  const isSaved = await queueWrite((database) => updateTopicHeader(database, topicId, header, now));
  if (!isSaved) return false;
  updateQueryData<TopicsFeed>(TOPICS_LIST_PREFIX, topicRenamedInFeed(topicId, header, now));
  updateQueryData<TopicSummaryRead>(topicSummaryKey(topicId), headerSavedInSummary(header));
  // Screens behind that may draw the topic's name (the picker, the deck, exams, Weak spots); they are only marked, so only the ones in front of the user later read.
  invalidateQueries(TOPICS_EXAM_CHOICE_PREFIX, questionsFlashcardsKey(topicId), [QUERY_ROOTS.exams, 'list'], [QUERY_ROOTS.exams, 'detail'], [QUERY_ROOTS.progress, 'weakSpots']);
  return true;
}

/**
 * Deletes the topic and its questions. Exams made from it keep their own copy.
 * It leaves every list held at once. The screens behind that drew it (its header, its questions, the exams and
 * progress that name it, the tour) read again once they are in front: the screen behind may come into view before
 * the delete has landed.
 */
export async function removeTopic(topicId: string): Promise<boolean> {
  logAction('Topic › Delete');
  const isRemoved = await queueWrite((database) => deleteTopic(database, topicId));
  if (isRemoved) deleteFlashcardFile(topicId);
  updateQueryData<TopicsFeed>(TOPICS_LIST_PREFIX, topicRemovedFromFeed(topicId));
  invalidateQueriesExcept(KEPT_BY_TOPIC_DELETE, REMOVED_TOPIC_STALE_ROOTS);
  return isRemoved;
}
