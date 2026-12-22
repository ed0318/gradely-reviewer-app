import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BackBar } from '@/components/BackBar';
import { EmptyState } from '@/components/EmptyState';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { useOpenOnce } from '@/components/useOpenOnce';
import { useTopicSummary } from '@/features/topics/hooks/useTopicSummary';
import { TemplateGradePicker } from '@/features/templates/components/TemplateGradePicker';
import { TemplateBoardPicker } from '@/features/templates/components/TemplateBoardPicker';
import { TemplateSubjectList } from '@/features/templates/components/TemplateSubjectList';
import { useTemplateSubjects } from '@/features/templates/hooks/useTemplateSubjects';
import { describeIntoTopic, TEMPLATE_IMPORT_WORDS } from '@/features/templates/templateImportWords';
import { color, font, space } from '@/theme/theme';

const WORDS = TEMPLATE_IMPORT_WORDS.subjects;

/** Import from templates, step one: the level's subjects (and, for Board exam, the board). Works offline. */
export default function TemplateSubjectsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state: summary, retry } = useTopicSummary(id);
  const subjects = useTemplateSubjects();
  const openOnce = useOpenOnce();
  const { state } = subjects;
  const grade = state.status === 'ready' ? state.grade : null;

  if (summary.status !== 'ready') {
    return (
      <Screen>
        <BackBar label={WORDS.backLabel} />
        {summary.status === 'loading' && <ActivityIndicator style={styles.loading} color={color.primary} accessibilityLabel="Loading" />}
        {summary.status === 'missing' && <EmptyState icon="topics" title="Topic not found" subtitle="It may have been deleted." />}
        {summary.status === 'error' && (
          <EmptyStateWithAction icon="error" title="Couldn't open the topic" subtitle="Something went wrong reading it from this phone." actionLabel="Try again" onAction={retry} />
        )}
      </Screen>
    );
  }

  const openSubject = (subjectKey: string) => openOnce(() => router.push({ pathname: '/topic/[id]/templates/[subjectKey]', params: grade === null ? { id, subjectKey } : { id, subjectKey, grade: String(grade) } }));
  return (
    <Screen>
      <PushedScreenHeader backLabel={WORDS.backLabel} eyebrow={describeIntoTopic(summary.topic.title)} title={WORDS.title} />
      {state.status === 'loading' && <ActivityIndicator style={styles.loading} color={color.primary} accessibilityLabel="Loading" />}
      {state.status === 'no_level' && <EmptyState icon="level" title={WORDS.noLevelTitle} subtitle={WORDS.noLevelSubtitle} />}
      {state.status === 'other' && <EmptyState icon="topics" title={WORDS.otherTitle} subtitle={WORDS.otherSubtitle} />}
      {state.status === 'ready' && (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={styles.line}>{WORDS.line}</Text>
          {state.level === 'board_exam' && <TemplateBoardPicker board={subjects.board} onChoose={subjects.chooseBoard} />}
          {state.grades.length > 0 && <TemplateGradePicker grades={state.grades} grade={state.grade} onChoose={subjects.chooseGrade} />}
          <TemplateSubjectList subjects={state.subjects} onOpen={openSubject} />
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 48 },
  content: { paddingHorizontal: space.gutter, paddingBottom: 32 },
  line: { fontFamily: font.uiRegular, fontSize: 13.5, lineHeight: 20, color: color.inkMuted, marginTop: 14, marginBottom: 18 },
});
