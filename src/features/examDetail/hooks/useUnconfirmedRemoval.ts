import { useCallback, useState } from 'react';
import { useConfirmDelete } from '@/components/ConfirmDeleteModal';
import { removeUnconfirmedAttempt } from '@/features/exams/actions';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { announceExamDeleted, leaveDeletedExamDetail } from '../deleteExamNavigation';

type Props = {
  attemptId: string;
  /** It is the exam's only attempt: the exam goes too, so the screen leaves. */
  removesExam: boolean;
  /** Read the exam again after the attempt is gone. */
  onReload: () => void;
};

/**
 * Remove an attempt whose charge was never confirmed: the confirmation first, then the attempt goes. If it was the
 * exam's only attempt the screen returns to the one below, otherwise the exam is read again. A failed remove leaves
 * everything as it was and `hasFailed` says so.
 */
export function useUnconfirmedRemoval({ attemptId, removesExam, onReload }: Props) {
  const { confirmDelete, confirmModal } = useConfirmDelete();
  const isMountedRef = useIsMountedRef();
  const [hasFailed, setHasFailed] = useState(false);

  const removeAndRefresh = useCallback(async () => {
    try {
      await removeUnconfirmedAttempt(attemptId);
    } catch (error) {
      console.warn('[reviewer] unconfirmed attempt not removed', error);
      if (isMountedRef.current) setHasFailed(true);
      return;
    }
    if (!isMountedRef.current) {
      if (removesExam) announceExamDeleted();
      return;
    }
    if (removesExam) leaveDeletedExamDetail();
    else onReload();
  }, [attemptId, removesExam, onReload, isMountedRef]);

  const askToRemove = useCallback(() => {
    setHasFailed(false);
    confirmDelete({
      title: 'Remove this attempt?',
      confirmLabel: 'Remove',
      confirmWord: null,
      cascadeItems: [
        { label: removesExam ? 'This exam and its unconfirmed charge' : 'The attempt whose charge was not confirmed', detail: 'Removed from this phone. Your points are not changed.' },
      ],
      keepItems: [{ label: 'Your points history', detail: 'Check it first: it shows whether the points were taken.' }],
      onConfirm: () => void removeAndRefresh(),
    });
  }, [removesExam, confirmDelete, removeAndRefresh]);

  return { askToRemove, confirmModal, hasFailed };
}
