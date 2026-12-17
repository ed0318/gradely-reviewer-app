import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { AnnouncedNote } from '@/components/AnnouncedNote';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import type { Exam } from '@/db/records';
import { ChargeSheets } from '@/features/exams/components/ChargeSheets';
import { SpendConfirmModal } from '@/features/exams/components/SpendConfirmModal';
import { space } from '@/theme/theme';
import { EXAM_DETAIL } from '../examDetailText';
import type { ExamDetailView } from '../examDetailView';
import type { ExamScores } from '../hooks/useExamDetail';
import { useExamFlashcardEntry } from '../hooks/useExamFlashcardEntry';
import { useExamDeletion } from '../hooks/useExamDeletion';
import { useExamRetake } from '../hooks/useExamRetake';
import { openAttemptToTake } from '../openAttemptToTake';
import { openExamFlashcards } from '../openExamFlashcards';
import { ExamAttemptsSection } from './ExamAttemptsSection';
import { ExamDetailFooter } from './ExamDetailFooter';
import { ExamDetailHeader } from './ExamDetailHeader';
import { ExamFactsLine } from './ExamFactsLine';
import { ExamScoresSection } from './ExamScoresSection';
import { ExamStatusCard } from './ExamStatusCard';
import { ExamUnconfirmedCard } from './ExamUnconfirmedCard';

type Props = {
  exam: Exam;
  topicTitle: string | null;
  view: ExamDetailView;
  scores: ExamScores;
  /** Read the exam again, keeping what is on screen. */
  onReload: () => void;
  onRetryScores: () => void;
};

/** The exam that was read: header, facts, the status card, SCORES and ATTEMPTS, and the one primary action in the footer. */
export function ExamDetailReady({ exam, topicTitle, view, scores, onReload, onRetryScores }: Props) {
  const retake = useExamRetake(view.footer.kind === 'retake' ? { attemptId: view.footer.sourceAttemptId, itemCount: view.footer.itemCount } : null, onReload);
  const deletion = useExamDeletion({ examId: exam.id, examName: exam.name, attemptCount: view.deleteAttemptCount });
  const flashcardEntry = useExamFlashcardEntry(exam.topicId, view.footer);
  return (
    <Screen>
      <ExamDetailHeader name={exam.name} isDeleteDisabled={retake.isBusy} onDelete={deletion.askToDelete} />
      {/* The footer is a sibling under the scroll area, so it never covers what scrolls. */}
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {deletion.hasFailed && <AnnouncedNote icon="error" text={EXAM_DETAIL.deleteFailed} />}
        <ExamFactsLine topicTitle={topicTitle} itemCount={exam.itemCount} createdAt={exam.createdAt} />
        {view.card !== null && <ExamStatusCard card={view.card} isChargeBusy={retake.isBusy} />}
        {view.unconfirmed.map((attempt) => (
          <ExamUnconfirmedCard key={attempt.attemptId} attempt={attempt} onReload={onReload} />
        ))}
        {view.history.length === 0 ? (
          <EmptyState inline icon="progress" title={EXAM_DETAIL.noScoresTitle} subtitle={EXAM_DETAIL.noScoresBody} />
        ) : (
          <>
            <ExamScoresSection scores={scores} onRetry={onRetryScores} />
            <ExamAttemptsSection rows={view.history} />
          </>
        )}
      </ScrollView>
      <ExamDetailFooter
        footer={view.footer}
        isBusy={retake.isBusy}
        onOpenAttempt={openAttemptToTake}
        onRetake={retake.retake}
        flashcardEntry={flashcardEntry}
        onStudyFlashcards={openExamFlashcards}
      />
      <SpendConfirmModal request={retake.confirmation.request} onCancel={retake.confirmation.cancel} onConfirm={retake.confirmation.confirm} />
      <ChargeSheets flow={retake.sheetsFlow} onKeepOffline={retake.dismissAndReload} />
      {deletion.confirmModal}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter, paddingTop: 16, paddingBottom: 24, gap: space.gap },
});
