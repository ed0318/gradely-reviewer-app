import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Bone } from '@/components/Bone';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { formatLongDay, formatShortDay } from '@/features/study/formatStudyDay';
import { useStudyToday } from '@/features/study/hooks/useStudyToday';
import { buildStudyCardView } from '@/features/study/studyCardView';
import { DailyGoalDialog } from '@/features/study/components/DailyGoalDialog';
import { ExamDateDialog } from '@/features/study/components/ExamDateDialog';
import { StudyGoalsCard } from '@/features/study/components/StudyGoalsCard';
import { space } from '@/theme/theme';
import { useStudyGoalEditing } from '../hooks/useStudyGoalEditing';
import { TODAY_EYEBROW, TODAY_ROWS } from '../progressTodayText';
import { ProgressEyebrow } from './ProgressEyebrow';
import { SetStudyGoalRow } from './SetStudyGoalRow';

const FORMATS = { short: formatShortDay, long: formatLongDay };

/**
 * TODAY, the top of Progress: the study goals card, and a row for each of the daily goal and the exam date that is not set
 * yet. A row opens the same dialog Settings uses. While the study read is out, a card of two bones holds the place.
 */
export function ProgressTodaySection() {
  const study = useStudyToday();
  const editing = useStudyGoalEditing();
  const { settings, today } = study;
  const view = useMemo(() => buildStudyCardView(study, FORMATS), [study]);
  if (study.status === 'loading') {
    return (
      <View style={styles.section}>
        <ProgressEyebrow label={TODAY_EYEBROW} />
        <View accessible accessibilityLabel="Loading today">
          <Card style={styles.loading}>
            <Bone width="46%" height={11} />
            <Bone width="70%" height={9} />
          </Card>
        </View>
      </View>
    );
  }
  const isGoalMissing = settings.dailyGoal === null;
  const isDateMissing = settings.examDate === null;
  return (
    <View style={styles.section}>
      <ProgressEyebrow label={TODAY_EYEBROW} />
      <StudyGoalsCard view={view} onEditDate={editing.openExamDate} onClearDate={editing.clearExamDate}>
        {isGoalMissing && <SetStudyGoalRow {...TODAY_ROWS.goal} onPress={editing.openDailyGoal} />}
        {isGoalMissing && isDateMissing && <Divider />}
        {isDateMissing && <SetStudyGoalRow {...TODAY_ROWS.date} onPress={editing.openExamDate} />}
      </StudyGoalsCard>
      <DailyGoalDialog visible={editing.openDialog === 'dailyGoal'} savedGoal={settings.dailyGoal} onSave={editing.changeDailyGoal} onClear={() => editing.changeDailyGoal(null)} onCancel={editing.close} />
      <ExamDateDialog visible={editing.openDialog === 'examDate'} savedDay={settings.examDate} today={today} onSave={editing.changeExamDate} onClear={() => editing.changeExamDate(null)} onCancel={editing.close} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: space.section },
  loading: { height: 76, justifyContent: 'center', gap: 10, paddingHorizontal: 18 },
});
