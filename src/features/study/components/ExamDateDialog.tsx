import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { DateTimeField } from '@/components/DateTimeField';
import { EditorDialog } from '@/components/EditorDialog';
import { color, font } from '@/theme/theme';
import { countDaysUntil } from '../studyCalendar';
import { dateToDay, dayToDate } from '../formatStudyDay';
import type { LocalDay } from '../studyTypes';
import { describeSavedDay } from '../studyWording';

type Props = {
  visible: boolean;
  /** The saved exam date, or null. A date that has passed is not offered again: the field starts at today. */
  savedDay: LocalDay | null;
  today: LocalDay;
  onSave: (day: LocalDay) => void;
  /** Removes the saved date. Offered only when one is saved. */
  onClear: () => void;
  onCancel: () => void;
};

/** "Exam date": one date, today or later, with a line saying what Save will do. Used by Settings and by Home's Edit. */
export function ExamDateDialog({ visible, savedDay, today, onSave, onClear, onCancel }: Props) {
  const startDay = savedDay !== null && countDaysUntil(savedDay, today) >= 0 ? savedDay : today;
  const [draft, setDraft] = useState(() => dayToDate(startDay));
  const [wasVisible, setWasVisible] = useState(visible);
  // Each time it opens the field starts again from what is saved (set while rendering, not in an effect).
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setDraft(dayToDate(startDay));
  }
  const draftDay = dateToDay(draft);
  return (
    <EditorDialog
      visible={visible}
      title="Exam date"
      subtitle="The day of your real exam, such as a board exam, CSE or school exam. Home counts down to it. Exams you make in the app are separate."
      dirty={draftDay !== startDay}
      onSave={() => onSave(draftDay)}
      onCancel={onCancel}
      onDelete={savedDay !== null ? onClear : undefined}
      deleteLabel="Clear"
    >
      <DateTimeField label="DATE" mode="date" value={draft} onChange={setDraft} minimumDate={dayToDate(today)} />
      <Text style={styles.live} accessibilityLiveRegion="polite">
        {describeSavedDay(countDaysUntil(draftDay, today))}
      </Text>
    </EditorDialog>
  );
}

const styles = StyleSheet.create({
  live: { fontFamily: font.uiRegular, fontSize: 12.5, color: color.inkMuted, marginTop: 10 },
});
