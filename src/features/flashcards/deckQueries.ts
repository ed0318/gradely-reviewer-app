import { openDatabase } from '@/db/client';
import type { Topic, TopicQuestion } from '@/db/records';
import { countQuestionsByTopic, listQuestionsByTopic } from '@/db/repositories/questions';
import { getTopic } from '@/db/repositories/topics';
import { throwIfAbandoned } from '@/features/topics/queries';
import { readFlashcardState } from '@/features/study/studyFiles';
import type { FlashcardState } from '@/features/study/studyTypes';

/** The flashcard deck's read, under the key `questionsFlashcardsKey(topicId)`. The database and the study files only: nothing here imports `src/api`. */

/** What the flashcard deck needs: the topic (or its absence), every question of it and the saved marks. */
export type FlashcardDeck =
  | { status: 'missing' }
  | { status: 'ready'; topic: Pick<Topic, 'id' | 'title'>; questions: TopicQuestion[]; state: FlashcardState };

/** The topic, every one of its questions (2 queries; a topic holds at most 100, though an older one may hold more) and the saved marks and choices. */
export async function readFlashcardDeck(topicId: string, signal: AbortSignal): Promise<FlashcardDeck> {
  const database = await openDatabase();
  const topic = await getTopic(database, topicId);
  if (!topic) return { status: 'missing' };
  const count = await countQuestionsByTopic(database, topicId);
  throwIfAbandoned(signal);
  const questions = count > 0 ? await listQuestionsByTopic(database, topicId, { limit: count, offset: 0 }) : [];
  const state = await readFlashcardState(topicId);
  return { status: 'ready', topic: { id: topic.id, title: topic.title }, questions, state };
}
