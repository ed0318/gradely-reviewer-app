import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocalQuery } from '@/lib/query';
import { examsQueryKeys } from '../examsQueryKeys';
import { readExamChoice, type ExamTopic } from '../queries';

export type { ExamTopic } from '../queries';

export type ExamTopicState = { status: 'loading' } | { status: 'error' } | { status: 'empty' } | { status: 'ready'; topic: ExamTopic };

/**
 * The topic the exam is made from (`['topics','examChoice',{topicId}]`). Starts with the one it was opened for (or a
 * sensible default), and `choose` swaps it. `onLoaded` runs with each topic once read, so the form can set its defaults
 * from it. A later read of the same topic (an exam saved, questions added) refreshes what is shown but only tells the
 * form when the topic's question count changed, so the suggested exam name does not move while an exam is being made.
 */
export function useExamTopic(initialTopicId: string | undefined, onLoaded: (topic: ExamTopic) => void) {
  const [topicId, setTopicId] = useState(initialTopicId);
  const { data, lastFailure, isFetching, refetch } = useLocalQuery<ExamTopic | null>({
    queryKey: examsQueryKeys.examChoice(topicId),
    queryFn: () => readExamChoice(topicId),
  });
  const onLoadedRef = useRef(onLoaded);
  const toldRef = useRef<ExamTopic | null>(null);
  useEffect(() => {
    onLoadedRef.current = onLoaded;
  });
  useEffect(() => {
    if (!data) return;
    const told = toldRef.current;
    if (told && told.id === data.id && told.questionCount === data.questionCount) return;
    toldRef.current = data;
    onLoadedRef.current(data);
  }, [data]);

  const choose = useCallback((next: string) => setTopicId(next), []);

  let state: ExamTopicState = { status: 'loading' };
  if (data) state = { status: 'ready', topic: data };
  else if (lastFailure !== null && !isFetching) state = { status: 'error' };
  else if (data === null) state = { status: 'empty' };
  return { state, choose, retry: refetch };
}
