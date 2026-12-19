import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { ConfirmDeleteModal, type CascadeItem } from '@/components/ConfirmDeleteModal';
import { space } from '@/theme/theme';
import { describeAttemptLine } from '../formatExam';
import type { AttemptToTake } from '../hooks/useAttemptToTake';
import { MusicPlayerSheet } from '@/features/music/components/MusicPlayerSheet';
import { useExamMusic } from '@/features/music/hooks/useExamMusic';
import { describeExamMusicState } from '@/features/music/musicWording';
import { useIsExamClockRunning } from '../hooks/useIsExamClockRunning';
import { useQuestionMap } from '../hooks/useQuestionMap';
import { useTakeSession } from '../hooks/useTakeSession';
import { QuestionMapSheet } from './QuestionMapSheet';
import { QuestionView } from './QuestionView';
import { TakeFooter } from './TakeFooter';
import { TakeHeader } from './TakeHeader';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** The exam on screen, once it is open: one question at a time (mockup 6). */
export function TakeExamSession({ data }: { data: Extract<AttemptToTake, { status: 'ready' }> }) {
  const session = useTakeSession(data);
  const { attempt, exam, questions } = data;
  const { counts } = session;
  const questionMap = useQuestionMap(counts.flagged);
  const isClockRunning = useIsExamClockRunning(session.isQuitOpen || session.isFinishing, session.persistProgress);

  // Music: only on this screen, held with the clock, faded out when the sitting is over.
  const music = useExamMusic(!session.isFinishing, isClockRunning);
  const [isMusicOpen, setIsMusicOpen] = useState(false);

  const submitItems: CascadeItem[] = [];
  if (counts.unanswered > 0) submitItems.push({ label: 'Left blank', detail: plural(counts.unanswered, 'question') });
  if (counts.flagged > 0) submitItems.push({ label: 'Flagged', detail: plural(counts.flagged, 'question') });
  if (submitItems.length === 0) submitItems.push({ label: 'All answered', detail: 'Every question has an answer.' });

  // From the Submit confirm: close it, then show only the flagged questions.
  const reviewFlagged = () => {
    session.setIsFinishOpen(false);
    questionMap.openFlagged();
  };

  return (
    <>
      <TakeHeader
        position={session.index + 1}
        total={questions.length}
        isFlagged={session.answer?.isFlagged ?? false}
        line={describeAttemptLine(exam.name, attempt.attemptNumber, attempt.sourceAttemptId !== null && !attempt.onlyMissed)}
        clock={session.clockRef}
        isClockRunning={isClockRunning}
        onQuit={() => session.setIsQuitOpen(true)}
        onOpenQuestionMap={questionMap.openAll}
        onToggleFlag={session.toggleFlag}
        onPause={session.persistProgress}
        music={music.isEnabled ? { state: describeExamMusicState(music), onOpen: () => setIsMusicOpen(true) } : undefined}
      />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <QuestionView key={session.question.id} question={session.question} given={session.answer?.given ?? null} onChoose={session.choose} onType={session.type} />
        </ScrollView>
        <TakeFooter canGoBack={session.index > 0} isLast={session.isLast} isBusy={session.isFinishing} onPrevious={session.previous} onNext={session.next} />
      </KeyboardAvoidingView>

      <QuestionMapSheet
        visible={questionMap.isOpen}
        flaggedOnly={questionMap.isFlaggedOnly}
        questions={questions}
        given={session.given}
        currentIndex={session.index}
        onClose={questionMap.close}
        onPick={(index) => {
          questionMap.close();
          session.goTo(index);
        }}
      />
      <MusicPlayerSheet visible={isMusicOpen} music={music} onClose={() => setIsMusicOpen(false)} />
      <ConfirmDeleteModal
        visible={session.isQuitOpen}
        title="Leave this exam?"
        cascadeHeading="WHAT HAPPENS"
        cascadeItems={[{ label: 'Your answers are saved', detail: 'Continue from Home any time. The clock stops while you are away.' }]}
        confirmWord={null}
        confirmLabel="Leave"
        warning={null}
        tone="primary"
        onCancel={() => session.setIsQuitOpen(false)}
        onConfirm={() => {
          session.setIsQuitOpen(false);
          session.leave();
        }}
      />
      <ConfirmDeleteModal
        visible={session.isFinishOpen}
        title="Submit your answers?"
        cascadeHeading="BEFORE YOU SUBMIT"
        cascadeItems={submitItems}
        confirmWord={null}
        confirmLabel="Submit"
        warning={null}
        tone="primary"
        extraAction={counts.flagged > 0 ? { label: 'Review flagged', onPress: reviewFlagged } : undefined}
        onCancel={() => session.setIsFinishOpen(false)}
        onConfirm={() => void session.finish()}
      />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: space.gutter, paddingTop: 20, paddingBottom: 24, flexGrow: 1 },
});
