import { useCallback, useState } from 'react';
import { saveDailyGoal, saveExamDate } from '@/features/study/studySettingsActions';

export type GoalDialogName = 'dailyGoal' | 'examDate';

/**
 * Which of the two Study goals dialogs Progress has open, and what a save or a clear does. The settings screens read
 * the same live study query, so a save shows on Today and in Settings at once; a failed write is logged by the action.
 */
export function useStudyGoalEditing() {
  const [openDialog, setOpenDialog] = useState<GoalDialogName | null>(null);
  const close = useCallback(() => setOpenDialog(null), []);
  const openDailyGoal = useCallback(() => setOpenDialog('dailyGoal'), []);
  const openExamDate = useCallback(() => setOpenDialog('examDate'), []);
  const changeDailyGoal = useCallback((goal: number | null) => {
    void saveDailyGoal(goal);
    setOpenDialog(null);
  }, []);
  const changeExamDate = useCallback((day: string | null) => {
    void saveExamDate(day);
    setOpenDialog(null);
  }, []);
  const clearExamDate = useCallback(() => void saveExamDate(null), []);
  return { openDialog, close, openDailyGoal, openExamDate, changeDailyGoal, changeExamDate, clearExamDate };
}
