import { useCallback, useRef, useState } from 'react';
import { router } from 'expo-router';
import { addBlankQuestion } from '@/features/questions/actions';

/**
 * Add question: puts an empty question at the end of its section and opens it. One tap, one question.
 * `onAdded` runs once it exists, before the editor opens.
 */
export function useAddQuestion(topicId: string, onAdded: () => void) {
  const [isAdding, setIsAdding] = useState(false);
  const isAddingRef = useRef(false);

  const addQuestion = useCallback(async () => {
    if (isAddingRef.current) return;
    isAddingRef.current = true;
    setIsAdding(true);
    try {
      const added = await addBlankQuestion(topicId);
      onAdded();
      router.push({ pathname: '/question/[id]', params: { id: added.id } });
    } catch (error) {
      console.warn('[reviewer] question not added', error);
    } finally {
      isAddingRef.current = false;
      setIsAdding(false);
    }
  }, [topicId, onAdded]);

  return { isAdding, addQuestion };
}
