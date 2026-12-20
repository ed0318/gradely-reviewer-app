import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BackBar } from '@/components/BackBar';
import { EmptyState } from '@/components/EmptyState';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { useOpenOnce } from '@/components/useOpenOnce';
import { useTopicSummary } from '@/features/topics/hooks/useTopicSummary';
import { TemplateSubjectList } from '@/features/templates/components/TemplateSubjectList';
import { useTemplateSubjects } from '@/features/templates/hooks/useTemplateSubjects';
import { BOARD_EXAMS } from '@/features/templates/levelSubjects';
import { describeIntoTopic, TEMPLATE_IMPORT_WORDS } from '@/features/templates/templateImportWords';
import type { BoardExam } from '@/features/templates/templateTypes';
import { color, font, space } from '@/theme/theme';

const BOARD_OPTIONS = BOARD_EXAMS.map(({ key, label }) => ({ key, label }));
const WORDS = TEMPLATE_IMPORT_WORDS.subjects;

/** Import from templates, step one: the level's subjects (and, for Board exam, the board). Works offline. */
export default function TemplateSubjectsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state: summary, retry } = useTopicSummary(id);
  const subjects = useTemplateSubjects();
  const openOnce = useOpenOnce();
  const { state } = subjects;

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

  const openSubject = (subjectKey: string) => openOnce(() => router.push({ pathname: '/topic/[id]/templates/[subjectKey]', params: { id, subjectKey } }));
  return (
    <Screen>
      <PushedScreenHeader backLabel={WORDS.backLabel} eyebrow={describeIntoTopic(summary.topic.title)} title={WORDS.title} />
      {state.status === 'loading' && <ActivityIndicator style={styles.loading} color={color.primary} accessibilityLabel="Loading" />}
      {state.status === 'no_level' && <EmptyState icon="level" title={WORDS.noLevelTitle} subtitle={WORDS.noLevelSubtitle} />}
      {state.status === 'other' && <EmptyState icon="topics" title={WORDS.otherTitle} subtitle={WORDS.otherSubtitle} />}
      {state.status === 'ready' && (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={styles.line}>{WORDS.line}</Text>
          {state.level === 'board_exam' && (
            <View style={styles.board}>
              <Text style={styles.boardLabel}>{WORDS.boardLabel}</Text>
              <View style={styles.segmented}>
                <Segmented options={BOARD_OPTIONS} value={subjects.board} onChange={(key) => subjects.chooseBoard(key as BoardExam)} wrapAtLargeText />
              </View>
            </View>
          )}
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
  board: { marginBottom: 18 },
  boardLabel: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 1, color: color.inkMuted, marginBottom: 9 },
  segmented: { flexDirection: 'row' },
});
