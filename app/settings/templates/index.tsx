import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { EmptyState } from '@/components/EmptyState';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { useOpenOnce } from '@/components/useOpenOnce';
import { TemplateGradePicker } from '@/features/templates/components/TemplateGradePicker';
import { TemplateBoardPicker } from '@/features/templates/components/TemplateBoardPicker';
import { TemplateSubjectList } from '@/features/templates/components/TemplateSubjectList';
import { useTemplateSubjects } from '@/features/templates/hooks/useTemplateSubjects';
import { describeBrowseEyebrow, TEMPLATE_BROWSE_WORDS } from '@/features/templates/templateBrowseWords';
import { useSignedInSession } from '@/state/AccountProvider';
import { color, font, space } from '@/theme/theme';

const WORDS = TEMPLATE_BROWSE_WORDS.subjects;

/** Settings → From Gradely → Question templates: the current level's subjects, to read. Works offline; nothing is imported here. */
export default function BrowseTemplateSubjectsScreen() {
  const { account } = useSignedInSession();
  const { state, board, chooseBoard, chooseGrade } = useTemplateSubjects();
  const grade = state.status === 'ready' ? state.grade : null;
  const openOnce = useOpenOnce();
  const openSubject = (subjectKey: string) => openOnce(() => router.push({ pathname: '/settings/templates/[subjectKey]', params: grade === null ? { subjectKey } : { subjectKey, grade: String(grade) } }));
  return (
    <Screen>
      <PushedScreenHeader backLabel={WORDS.backLabel} eyebrow={describeBrowseEyebrow(account.educationLevel ?? null)} title={WORDS.title} />
      {state.status === 'loading' && <ActivityIndicator style={styles.loading} color={color.primary} accessibilityLabel="Loading" />}
      {state.status === 'no_level' && <EmptyState icon="level" title={WORDS.noLevelTitle} subtitle={WORDS.noLevelSubtitle} />}
      {state.status === 'other' && <EmptyState icon="topics" title={WORDS.otherTitle} subtitle={WORDS.otherSubtitle} />}
      {state.status === 'ready' && (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={styles.line}>{WORDS.line}</Text>
          {state.level === 'board_exam' && <TemplateBoardPicker board={board} onChoose={chooseBoard} />}
          {state.grades.length > 0 && <TemplateGradePicker grades={state.grades} grade={state.grade} onChoose={chooseGrade} />}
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
