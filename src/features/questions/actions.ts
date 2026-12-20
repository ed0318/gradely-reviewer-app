import { queueWrite } from '@/db/client';
import type { QuestionType, TopicQuestion } from '@/db/records';
import { moveQuestionWithinSection } from '@/db/repositories/questionOrder';
import { deleteQuestion, insertQuestionInSectionIfRoom, restoreQuestion, saveEditedQuestion } from '@/db/repositories/questions';
import { TOPICS_EXAM_CHOICE_PREFIX, TOPICS_LIST_PREFIX, topicSummaryKey } from '@/features/topics/queries';
import { announceTopicsChanged } from '@/features/topics/topicsChangeSignal';
import { createId } from '@/lib/ids';
import { invalidateQueries, updateQueryData } from '@/lib/query/queryInvalidation';
import type { QueryPrefix } from '@/lib/query/queryKeys';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';
import { questionAddedToFeed, questionMovedInFeed, questionSavedInDetail, questionSavedInFeed } from './cache';
import { buildBlankQuestion } from './questionDraft';
import { logAction } from '@/devLog/actionLog';
import { QUESTIONS_FLASHCARDS_PREFIX, QUESTIONS_LIST_PREFIX, questionDetailKey, questionsFlashcardsKey, type QuestionDetailRead, type QuestionFeed } from './queries';
import { serverNow } from '@/lib/serverClock';

const TOUR_TICKS: QueryPrefix = [QUERY_ROOTS.local, 'summary'];

/**
 * What a change in a topic's question count marks stale besides the question list the save updated itself: the
 * topics lists (count and order, since a save touches the topic), the topic's header, the exam picker, its flashcard
 * deck and the tour's Done ticks. Screens in front read again at once; the ones behind read once they are back in front.
 */
function markTopicCountStale(topicId: string): void {
  invalidateQueries(TOPICS_LIST_PREFIX, topicSummaryKey(topicId), TOPICS_EXAM_CHOICE_PREFIX, questionsFlashcardsKey(topicId), TOUR_TICKS);
}

/**
 * Adds an empty question at the end of its section, ready to be filled in. Multiple choice unless a type is given (Next question keeps
 * the type just written). Null when the topic is full (`MAX_TOPIC_QUESTIONS`, counted inside the write): nothing is added, so no blank
 * question is opened and the lists are left as they are.
 */
export async function addBlankQuestion(topicId: string, now: number = serverNow(), type: QuestionType = 'multiple'): Promise<TopicQuestion | null> {
  logAction('Question › Create');
  const question = buildBlankQuestion(type, topicId, createId(), createId);
  const added = await queueWrite((database) => insertQuestionInSectionIfRoom(database, question, now));
  if (added === null) return null;
  updateQueryData<QuestionFeed>(QUESTIONS_LIST_PREFIX, questionAddedToFeed(added));
  markTopicCountStale(topicId);
  return added;
}

/** Saves what the editor holds. Null when the question is gone. */
export async function saveQuestion(question: TopicQuestion, now: number = serverNow()): Promise<TopicQuestion | null> {
  logAction('Question › Edit');
  const saved = await queueWrite((database) => saveEditedQuestion(database, question, now));
  if (!saved) return null;
  updateQueryData<QuestionFeed>(QUESTIONS_LIST_PREFIX, questionSavedInFeed(saved));
  updateQueryData<QuestionDetailRead>(questionDetailKey(saved.id), questionSavedInDetail(saved));
  invalidateQueries(TOPICS_LIST_PREFIX, TOPICS_EXAM_CHOICE_PREFIX, questionsFlashcardsKey(saved.topicId));
  return saved;
}

/**
 * Deletes a question and returns it whole, so Undo can put it back. The screen that deleted it takes its row out of
 * its own list (it knows the row's number); the screens behind are marked stale here.
 */
export async function removeQuestion(questionId: string, now: number = serverNow()): Promise<TopicQuestion | null> {
  const removed = await deleteQuestionRow(questionId, now);
  if (removed) markTopicCountStale(removed.topicId);
  return removed;
}

/** Undo: the question comes back with the same id, in the place it had. The screen that undid it puts its row back itself. */
export async function undoRemoveQuestion(question: TopicQuestion, now: number = serverNow()): Promise<void> {
  logAction('Question › Undo delete');
  await queueWrite((database) => restoreQuestion(database, question, now));
  markTopicCountStale(question.topicId);
}

/**
 * Moves a question one place within its section. The list swaps the two rows in place; the flashcard decks are marked
 * stale, and so are the topics lists and the exam picker, because the move touches the topic's updated_at (sort order, "Updated …").
 */
export async function moveQuestion(questionId: string, direction: -1 | 1, now: number = serverNow()): Promise<boolean> {
  logAction('Question › Move');
  const isMoved = await queueWrite((database) => moveQuestionWithinSection(database, questionId, direction, now));
  if (!isMoved) return false;
  updateQueryData<QuestionFeed>(QUESTIONS_LIST_PREFIX, questionMovedInFeed(questionId, direction));
  invalidateQueries(QUESTIONS_FLASHCARDS_PREFIX, TOPICS_LIST_PREFIX, TOPICS_EXAM_CHOICE_PREFIX);
  return true;
}

function deleteQuestionRow(questionId: string, now: number = serverNow()): Promise<TopicQuestion | null> {
  logAction('Question › Delete');
  return queueWrite((database) => deleteQuestion(database, questionId, now));
}

/** Deletes a question (a blank one swept away, or one deleted from its editor), then tells the lists to re-read. */
export async function deleteQuestionAndRefreshLists(questionId: string): Promise<void> {
  await deleteQuestionRow(questionId);
  announceTopicsChanged();
}
