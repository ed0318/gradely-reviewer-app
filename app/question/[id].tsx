import React, { useCallback } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BackBar } from '@/components/BackBar';
import { useConfirmDelete } from '@/components/ConfirmDeleteModal';
import { EmptyState } from '@/components/EmptyState';
import { InfoNote } from '@/components/InfoNote';
import { PrimaryPill } from '@/components/PrimaryPill';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { scaledControl } from '@/layout/tabletScale';
import { AnswerSection } from '@/features/questions/components/AnswerSection';
import { LabeledField } from '@/features/questions/components/LabeledField';
import { LockedQuestionView } from '@/features/questions/components/LockedQuestionView';
import { MoveButtons } from '@/features/questions/components/MoveButtons';
import { PointsField } from '@/features/questions/components/PointsField';
import { QuestionTypePicker } from '@/features/questions/components/QuestionTypePicker';
import { QuestionEditorFooter } from '@/features/questions/components/QuestionEditorFooter';
import { QuestionEditorHeader } from '@/features/questions/components/QuestionEditorHeader';
import { useFinishQuestion } from '@/features/questions/hooks/useFinishQuestion';
import { useNextQuestion } from '@/features/questions/hooks/useNextQuestion';
import { useQuestionEditor } from '@/features/questions/hooks/useQuestionEditor';
import { LOCKED_WORDS } from '@/features/questions/lockedWords';
import { QUESTION_PLACEHOLDER, findQuestionProblem } from '@/features/questions/questionRules';
import { color, space } from '@/theme/theme';

/** Mockup 4: write one question. Saves as you type; Move up / Move down act within its section. */
export default function QuestionEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const editor = useQuestionEditor(id);
  const { confirmDelete, confirmModal } = useConfirmDelete();
  const { question, place } = editor;
  const next = useNextQuestion(question, place, editor.flush);
  const leave = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/topics')), []);
  const done = useFinishQuestion(editor.flush, leave);

  if (!question) {
    return (
      <Screen>
        <BackBar label="Topic" />
        {editor.loadStatus === 'loading' && <ActivityIndicator style={styles.centered} color={color.primary} accessibilityLabel="Loading question" />}
        {editor.loadStatus === 'missing' && <EmptyState icon="topics" title="Question not found" subtitle="It may have been deleted." />}
        {editor.loadStatus === 'error' && (
          <View style={styles.centered}>
            <EmptyState icon="error" title="Couldn't open the question" subtitle="Something went wrong reading it from this phone." />
            <View style={styles.emptyAction}>
              <PrimaryPill label="Try again" icon="refresh" tone="sheet" style={styles.actionPill} onPress={editor.retry} />
            </View>
          </View>
        )}
      </Screen>
    );
  }

  if (editor.loadStatus === 'locked') {
    return (
      <Screen>
        <PushedScreenHeader backLabel="Topic" eyebrow={LOCKED_WORDS.eyebrow} title={place ? `Question ${place.number}` : 'Question'} />
        <LockedQuestionView question={question} place={place} onMove={(direction) => void editor.move(direction)} />
      </Screen>
    );
  }

  const problem = findQuestionProblem(question);
  const askToDelete = () =>
    confirmDelete({
      title: 'Delete this question?',
      confirmWord: null,
      cascadeItems: [{ label: place ? `Question ${place.number}` : 'This question', detail: question.question.trim() || 'No wording yet.' }],
      onConfirm: () => {
        leave();
        void editor.deleteThisQuestion();
      },
    });

  return (
    <Screen>
      <QuestionEditorHeader title={place ? `Question ${place.number}` : 'Question'} saveStatus={editor.saveStatus} onDelete={askToDelete} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <QuestionTypePicker type={question.type} onChangeType={(type) => editor.change({ kind: 'type', type })} />
          <LabeledField
            label="QUESTION"
            value={question.question}
            onChangeText={(text) => editor.change({ kind: 'wording', text })}
            placeholder={QUESTION_PLACEHOLDER[question.type]}
            isMultiline
            shouldAutoFocus={!question.question}
          />
          <PointsField key={question.id} initialPoints={question.point} onChangePoints={(value) => editor.change({ kind: 'points', value })} />
          <AnswerSection question={question} onChange={editor.change} />
          {problem && <InfoNote tone="danger" icon="error" text={problem} />}
          {place && <MoveButtons canMoveUp={place.indexInSection > 0} canMoveDown={place.indexInSection < place.sectionSize - 1} onMove={(direction) => void editor.move(direction)} />}
        </ScrollView>
        {/* Pinned, so neither button needs a scroll; the form autosaves, Done only flushes and goes back, Next question flushes and opens a new one. */}
        <QuestionEditorFooter
          type={question.type}
          isAdding={next.isAdding}
          isFinishing={done.isFinishing}
          hasFailed={next.hasFailed || done.errorText !== null}
          errorText={done.errorText ?? next.errorText}
          onDone={() => void done.finish()}
          onNext={() => void next.addNext()}
        />
      </KeyboardAvoidingView>
      {confirmModal}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: space.gutter, paddingBottom: 24, gap: 20 },
  centered: { flex: 1, justifyContent: 'center' },
  emptyAction: { alignItems: 'center', paddingBottom: 48, marginTop: -16 },
  actionPill: { height: scaledControl(46) },
});
