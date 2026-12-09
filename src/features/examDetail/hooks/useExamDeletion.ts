import { useCallback, useState } from 'react';
import { useConfirmDelete } from '@/components/ConfirmDeleteModal';
import { buildDeleteExamWarning } from '@/features/exams/deleteExamWarning';
import { removeExam } from '@/features/exams/actions';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { announceExamDeleted, leaveDeletedExamDetail } from '../deleteExamNavigation';

type Props = { examId: string; examName: string; attemptCount: number };

/**
 * Delete from the detail's menu: the warning first (the same words as Results), then the exam and its attempts go
 * and the screen below returns. If the delete fails nothing is removed, the screen stays, and `hasFailed` says so.
 */
export function useExamDeletion({ examId, examName, attemptCount }: Props) {
  const { confirmDelete, confirmModal } = useConfirmDelete();
  const isMountedRef = useIsMountedRef();
  const [hasFailed, setHasFailed] = useState(false);

  const deleteAndLeave = useCallback(async () => {
    try {
      await removeExam(examId);
    } catch (error) {
      console.warn('[reviewer] exam not deleted', error);
      if (isMountedRef.current) setHasFailed(true);
      return;
    }
    // If the screen is already gone the stack is not ours to move: only say it worked.
    if (isMountedRef.current) leaveDeletedExamDetail();
    else announceExamDeleted();
  }, [examId, isMountedRef]);

  const askToDelete = useCallback(() => {
    setHasFailed(false);
    confirmDelete({
      title: `Delete “${examName}”?`,
      confirmLabel: 'Delete exam',
      ...buildDeleteExamWarning(attemptCount),
      onConfirm: () => void deleteAndLeave(),
    });
  }, [examName, attemptCount, confirmDelete, deleteAndLeave]);

  return { askToDelete, confirmModal, hasFailed };
}
