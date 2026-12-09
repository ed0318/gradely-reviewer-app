import React from 'react';
import type { LocalDay, StudySettings } from '../studyTypes';
import { DailyGoalDialog } from './DailyGoalDialog';
import { ExamDateDialog } from './ExamDateDialog';
import { ReminderTimeDialog } from './ReminderTimeDialog';

export type StudyDialogName = 'examDate' | 'dailyGoal' | 'reminderTime';

type Props = {
  openDialog: StudyDialogName | null;
  settings: StudySettings;
  today: LocalDay;
  onClose: () => void;
  onSaveExamDate: (day: LocalDay | null) => void;
  onSaveDailyGoal: (goal: number | null) => void;
  onSaveReminderTime: (time: { hour: number; minute: number }) => void;
};

/** The three Study goals dialogs, one open at a time. A save or a clear is handed on and the dialog closes. */
export function StudyGoalDialogs({ openDialog, settings, today, onClose, onSaveExamDate, onSaveDailyGoal, onSaveReminderTime }: Props) {
  return (
    <>
      <ExamDateDialog
        visible={openDialog === 'examDate'}
        savedDay={settings.examDate}
        today={today}
        onSave={(day) => {
          onSaveExamDate(day);
          onClose();
        }}
        onClear={() => {
          onSaveExamDate(null);
          onClose();
        }}
        onCancel={onClose}
      />
      <DailyGoalDialog
        visible={openDialog === 'dailyGoal'}
        savedGoal={settings.dailyGoal}
        onSave={(goal) => {
          onSaveDailyGoal(goal);
          onClose();
        }}
        onClear={() => {
          onSaveDailyGoal(null);
          onClose();
        }}
        onCancel={onClose}
      />
      <ReminderTimeDialog
        visible={openDialog === 'reminderTime'}
        hour={settings.reminder.hour}
        minute={settings.reminder.minute}
        onSave={(time) => {
          onSaveReminderTime(time);
          onClose();
        }}
        onCancel={onClose}
      />
    </>
  );
}
