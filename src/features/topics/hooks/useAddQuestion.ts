import { useCallback, useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { addBlankQuestion } from '@/features/questions/actions';

/**
 * Add question: puts an empty question at the end of its section and opens it. One tap, one question: a second tap while it works
 * does nothing, and the write counts the topic again, so two quick taps at 99 questions add one. A full topic opens no blank
 * question; `isFullNoticeOpen` shows the message until `closeFullNotice`. `onAdded` runs once it exists, before the editor opens.
 */
export function useAddQuestion(topicId: string, onAdded: () => void) {
  const [isAdding, setIsAdding] = useState(false);
  const [isFullNoticeOpen, setIsFullNoticeOpen] = useState(false);
  const isAddingRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const addQuestion = useCallback(async () => {
    if (isAddingRef.current) return;
    isAddingRef.current = true;
    setIsAdding(true);
    try {
      const added = await addBlankQuestion(topicId);
      if (added === null) {
        if (isMountedRef.current) setIsFullNoticeOpen(true);
        return;
      }
      onAdded();
      router.push({ pathname: '/question/[id]', params: { id: added.id } });
    } catch (error) {
      console.warn('[reviewer] question not added', error);
    } finally {
      isAddingRef.current = false;
      if (isMountedRef.current) setIsAdding(false);
    }
  }, [topicId, onAdded]);

  const closeFullNotice = useCallback(() => setIsFullNoticeOpen(false), []);

  return { isAdding, addQuestion, isFullNoticeOpen, closeFullNotice };
}
