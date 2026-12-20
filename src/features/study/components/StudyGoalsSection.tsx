import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Note } from '@/components/Note';
import { SettingsSection } from '@/features/account/components/settings/SettingsSection';
import type { SettingRow } from '@/features/account/components/settings/SettingsRows';
import { space } from '@/theme/theme';
import { useDailyStudyReminder } from '../hooks/useDailyStudyReminder';
import { useStudySettings } from '../hooks/useStudySettings';
import { formatClock, formatShortDay } from '../formatStudyDay';
import { saveDailyGoal, saveExamDate, saveStreakShown } from '../studySettingsActions';
import { describeGoalValue, describeStudyGoalsSummary } from '../studyWording';
import { StudyGoalDialogs, type StudyDialogName } from './StudyGoalDialogs';

const PERMISSION_NOTE = 'Notifications are off for this app, so the daily reminder will not ring.';
const SCHEDULE_FAILED_NOTE = 'The daily reminder could not be set. Try again.';

/** Settings' "Study goals" group, after Notifications: exam date, daily goal, streak, and the daily reminder. Every value can be cleared. */
export function StudyGoalsSection() {
  const { status, settings, today } = useStudySettings();
  const reminder = useDailyStudyReminder(settings.reminder);
  const [openDialog, setOpenDialog] = useState<StudyDialogName | null>(null);
  const closeDialog = useCallback(() => setOpenDialog(null), []);
  if (status === 'loading') return null;

  const rows: SettingRow[] = [
    { icon: 'event', label: 'Exam date', hint: 'The day of your real exam', value: settings.examDate ? formatShortDay(settings.examDate) : 'Off', onPress: () => setOpenDialog('examDate') },
    { icon: 'progress', label: 'Daily goal', hint: 'Questions to study each day', value: describeGoalValue(settings.dailyGoal), onPress: () => setOpenDialog('dailyGoal') },
    {
      icon: 'eye',
      label: 'Show streak',
      hint: 'Shows your streak in the Study goals card on Home.',
      switch: { isOn: settings.isStreakShown, onToggle: (isOn) => void saveStreakShown(isOn) },
    },
    {
      icon: 'bell',
      label: 'Daily reminder',
      hint: 'A notification on this phone at the time you pick.',
      switch: { isOn: reminder.isOn, onToggle: reminder.toggle },
    },
    ...(reminder.isOn
      ? [{ icon: 'clock' as const, label: 'Reminder time', value: formatClock(settings.reminder.hour, settings.reminder.minute), onPress: () => setOpenDialog('reminderTime') }]
      : []),
  ];

  return (
    <>
      <SettingsSection icon="event" title="Study goals" summary={describeStudyGoalsSummary(settings, today)} rows={rows} tourTarget="settings.studyGoals" />
      {reminder.isBlocked && (
        <View style={styles.note}>
          <Note
            tone="warn"
            icon="bell"
            text={PERMISSION_NOTE}
            actions={[{ label: 'Open settings', onPress: reminder.openPhoneSettings }]}
          />
        </View>
      )}
      {reminder.isScheduleFailed && !reminder.isBlocked && (
        <View style={styles.note}>
          <Note tone="warn" icon="bell" text={SCHEDULE_FAILED_NOTE} />
        </View>
      )}
      <StudyGoalDialogs
        openDialog={openDialog}
        settings={settings}
        today={today}
        onClose={closeDialog}
        onSaveExamDate={(day) => void saveExamDate(day)}
        onSaveDailyGoal={(goal) => void saveDailyGoal(goal)}
        onSaveReminderTime={reminder.saveTime}
      />
    </>
  );
}

const styles = StyleSheet.create({
  note: { marginBottom: space.gap },
});
