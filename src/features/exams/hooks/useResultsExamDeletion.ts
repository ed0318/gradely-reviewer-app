import { useCallback, useState } from 'react';
import { announceExamDeleted, leaveToExamsTabAfterDelete } from '@/features/examDetail/deleteExamNavigation';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { removeExam } from '../actions';

/**
 * Delete from Results: the dialog closes, the exam goes (reminders first, then the rows), and only then does the
 * screen leave and say so. If the delete fails nothing is removed, Results stays, and `hasDeleteFailed` says so.
 * If the screen is already gone when it finishes, the stack is left alone and it only announces.
 */
export function useResultsExamDeletion(examId: string | null) {
  const isMountedRef = useIsMountedRef();
  const [isDeleteOpen, setIsDeleteOpenState] = useState(false);
  const [hasDeleteFailed, setHasDeleteFailed] = useState(false);

  const setIsDeleteOpen = useCallback((isOpen: boolean) => {
    if (isOpen) setHasDeleteFailed(false);
    setIsDeleteOpenState(isOpen);
  }, []);

  const deleteExam = useCallback(async () => {
    if (!examId) return;
    setIsDeleteOpenState(false);
    try {
      await removeExam(examId);
    } catch (error) {
      console.warn('[reviewer] exam not deleted', error);
      if (isMountedRef.current) setHasDeleteFailed(true);
      return;
    }
    // The detail may sit under Results: clear the stack to the Exams tab so no screen of the deleted exam is left.
    if (isMountedRef.current) leaveToExamsTabAfterDelete();
    else announceExamDeleted();
  }, [examId, isMountedRef]);

  return { isDeleteOpen, setIsDeleteOpen, hasDeleteFailed, deleteExam };
}
