import { useCallback, useEffect, useState } from 'react';
import { openDatabase } from '@/db/client';
import type { Topic, TopicQuestion } from '@/db/records';
import { countQuestionsByTopic, listQuestionsByTopic } from '@/db/repositories/questions';
import { getTopic } from '@/db/repositories/topics';
import { readFlashcardState } from '@/features/study/studyFiles';
import type { FlashcardState } from '@/features/study/studyTypes';

export type FlashcardData =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'missing' }
  | { status: 'ready'; topic: Pick<Topic, 'id' | 'title'>; questions: TopicQuestion[]; state: FlashcardState };

/**
 * Reads what the deck needs, once: the topic, every one of its questions (2 queries; a topic holds
 * at most 500) and the saved marks and choices. The local database and files are the source, so
 * this works with no network.
 */
export function useFlashcardData(topicId: string) {
  const [data, setData] = useState<FlashcardData>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isActive = true;
    void (async () => {
      const database = await openDatabase();
      const topic = await getTopic(database, topicId);
      if (!topic) return isActive ? setData({ status: 'missing' }) : undefined;
      const count = await countQuestionsByTopic(database, topicId);
      const questions = count > 0 ? await listQuestionsByTopic(database, topicId, { limit: count, offset: 0 }) : [];
      const state = await readFlashcardState(topicId);
      if (isActive) setData({ status: 'ready', topic: { id: topic.id, title: topic.title }, questions, state });
    })().catch((error: unknown) => {
      console.warn('[reviewer] flashcards not read', error);
      if (isActive) setData({ status: 'error' });
    });
    return () => {
      isActive = false;
    };
  }, [topicId, attempt]);

  const retry = useCallback(() => {
    setData({ status: 'loading' });
    setAttempt((count) => count + 1);
  }, []);

  return { data, retry };
}
