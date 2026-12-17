import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { EmptyState } from '@/components/EmptyState';
import { PrimaryPill } from '@/components/PrimaryPill';
import { Screen } from '@/components/Screen';
import { scaledControl } from '@/layout/tabletScale';
import { NewExamHeader } from '@/features/exams/components/NewExamHeader';
import { ChargeSheets } from '@/features/exams/components/ChargeSheets';
import { CreateExamFooter } from '@/features/exams/components/CreateExamFooter';
import { EmptyExamTopicNotice } from '@/features/exams/components/EmptyExamTopicNotice';
import { ExamCostStrip } from '@/features/exams/components/ExamCostStrip';
import { ExamNameField } from '@/features/exams/components/ExamNameField';
import { SpendConfirmModal } from '@/features/exams/components/SpendConfirmModal';
import { TemplateExamOptions } from '@/features/exams/components/TemplateExamOptions';
import { SchedulePanel } from '@/features/exams/components/SchedulePanel';
import { ToggleRow } from '@/features/exams/components/ToggleRow';
import { TopicPickerModal } from '@/features/exams/components/TopicPickerModal';
import { TopicPickerRow } from '@/features/exams/components/TopicPickerRow';
import { useCreateExam } from '@/features/exams/hooks/useCreateExam';
import { Card } from '@/components/Card';
import { color, space } from '@/theme/theme';

/** New exam (mockup 5). Opened from Home, or from a topic with its `topicId`. */
export default function NewExamScreen() {
  const { topicId } = useLocalSearchParams<{ topicId?: string }>();
  const create = useCreateExam(typeof topicId === 'string' ? topicId : undefined);
  const { form, flow } = create;
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  if (create.topic.status === 'loading') {
    return (
      <Screen>
        <NewExamHeader />
        <ActivityIndicator style={styles.loading} color={color.primary} accessibilityLabel="Loading your topics" />
      </Screen>
    );
  }
  if (create.topic.status === 'error') {
    return (
      <Screen>
        <NewExamHeader />
        <EmptyState icon="error" title="Couldn't read your topics" subtitle="Something went wrong reading this phone." />
        <View style={styles.emptyAction}>
          <PrimaryPill label="Try again" icon="refresh" tone="sheet" style={styles.actionPill} onPress={create.retryTopic} />
        </View>
      </Screen>
    );
  }
  if (create.topic.status === 'empty') {
    return (
      <Screen>
        <NewExamHeader />
        <EmptyState icon="topics" title="Make a topic first" subtitle="An exam is made from the questions in a topic. Topics are free." />
        <View style={styles.emptyAction}>
          <PrimaryPill label="Go to Topics" icon="topics" tone="navy" style={styles.actionPill} onPress={() => router.replace('/(tabs)/topics')} />
        </View>
      </Screen>
    );
  }

  const topic = create.topic.topic;
  const hasNoQuestions = topic.questionCount === 0;
  return (
    <Screen>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <NewExamHeader />
        <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <ExamNameField value={form.name} onChangeText={form.setName} />
          <TopicPickerRow topic={form.topic ?? topic} onChange={() => setIsPickerOpen(true)} />
          {!hasNoQuestions && <TemplateExamOptions form={form} />}
          {hasNoQuestions ? (
            <EmptyExamTopicNotice topicId={topic.id} topicTitle={topic.title} />
          ) : (
            <ExamCostStrip itemCount={form.pricedCount} questionCount={form.isTemplateTopic ? form.poolCount : topic.questionCount} balanceUnits={form.balanceUnits} />
          )}
          <Card>
            <ToggleRow title="Shuffle questions" subtitle="New order every time you take it" value={form.shuffleQuestions} onChange={form.setShuffleQuestions} />
            <ToggleRow title="Shuffle choices" subtitle="A–D move around each attempt" value={form.shuffleChoices} onChange={form.setShuffleChoices} />
            <ToggleRow
              title="Schedule it"
              subtitle={form.isScheduled ? 'Pick a date, time and reminder' : 'Off · start right now'}
              value={form.isScheduled}
              onChange={create.toggleSchedule}
              hasDivider={form.isScheduled}
            />
            {form.isScheduled && <SchedulePanel form={form} permission={create.reminderPermission} />}
          </Card>
        </ScrollView>
        <CreateExamFooter
          isScheduled={form.isScheduled}
          costUnits={form.costUnits}
          balanceUnits={form.balanceUnits}
          balanceAfter={form.balanceAfter}
          problem={create.visibleProblem}
          isBusy={flow.isBusy}
          isDisabled={hasNoQuestions}
          onSubmit={create.submit}
        />
      </KeyboardAvoidingView>
      <TopicPickerModal visible={isPickerOpen} onChoose={create.chooseTopic} onClose={() => setIsPickerOpen(false)} />
      <SpendConfirmModal request={create.confirmation.request} onCancel={create.confirmation.cancel} onConfirm={create.confirmation.confirm} />
      <ChargeSheets flow={flow} onKeepOffline={leave} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: space.gutter, paddingBottom: 24, gap: 20 },
  emptyAction: { alignItems: 'center', paddingBottom: 48, marginTop: -16 },
  actionPill: { height: scaledControl(46) },
  loading: { marginTop: 48 },
});
