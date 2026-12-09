import React, { useCallback, useMemo, useState } from 'react';
import type { ViewStyle } from 'react-native';
import { View } from 'react-native';
import { Eyebrow } from '@/components/Eyebrow';
import type { StudyToday } from '../hooks/useStudyToday';
import { formatLongDay, formatShortDay } from '../formatStudyDay';
import { buildStudyCardView } from '../studyCardView';
import { saveExamDate } from '../studySettingsActions';
import { ExamDateDialog } from './ExamDateDialog';
import { StudyGoalsCard } from './StudyGoalsCard';

const FORMATS = { short: formatShortDay, long: formatLongDay };

/**
 * Home's STUDY GOALS block: the eyebrow and one card, placed between the New exam
 * and New topic cards and Continue reviewing. Nothing at all (no space) while no
 * exam date and no goal is set. Edits live in Settings; only a passed exam date
 * offers Edit and Clear here, and Edit opens the same dialog Settings uses.
 */
export function StudyGoalsHome({ study, style }: { study: StudyToday; style?: ViewStyle }) {
  const [isEditingDate, setIsEditingDate] = useState(false);
  const closeEditor = useCallback(() => setIsEditingDate(false), []);
  const openEditor = useCallback(() => setIsEditingDate(true), []);
  const clearDate = useCallback(() => void saveExamDate(null), []);
  const clearDateFromEditor = useCallback(() => {
    void saveExamDate(null);
    setIsEditingDate(false);
  }, []);
  const saveDate = useCallback((day: string) => {
    void saveExamDate(day);
    setIsEditingDate(false);
  }, []);
  const view = useMemo(() => buildStudyCardView(study, FORMATS), [study]);
  if (!view) return null;

  return (
    <View style={style}>
      <Eyebrow label="STUDY GOALS" />
      <StudyGoalsCard view={view} onEditDate={openEditor} onClearDate={clearDate} />
      <ExamDateDialog visible={isEditingDate} savedDay={study.settings.examDate} today={study.today} onSave={saveDate} onClear={clearDateFromEditor} onCancel={closeEditor} />
    </View>
  );
}
