import React from 'react';
import type { TopicQuestion } from '@/db/records';
import type { FlashcardState } from '@/features/study/studyTypes';
import { useFlashcardSession } from '../hooks/useFlashcardSession';
import { FlashcardDeckView } from './FlashcardDeckView';
import { FlashcardEnd } from './FlashcardEnd';
import { FlashcardSetup } from './FlashcardSetup';

type Props = { topicId: string; topicTitle: string; questions: TopicQuestion[]; initial: FlashcardState };

/** Setup, deck or end, depending on where the student is. Mounted once the questions are read. */
export function FlashcardsSession({ topicId, topicTitle, questions, initial }: Props) {
  const session = useFlashcardSession(topicId, questions, initial);
  const { phase, run, counts } = session;

  if (phase === 'deck' && run) return <FlashcardDeckView topicTitle={topicTitle} run={run} isMarkUnsaved={session.isMarkUnsaved} onMark={session.mark} />;
  if (phase === 'end' && run) {
    return (
      <FlashcardEnd
        knew={run.knew}
        learning={run.learning}
        knownInTopic={counts.known}
        totalInTopic={counts.total}
        stillLearningInTopic={counts.learning}
        onStudyStillLearning={session.studyStillLearning}
        onStartOver={session.startOver}
      />
    );
  }
  return (
    <FlashcardSetup
      topicTitle={topicTitle}
      counts={counts}
      prefs={session.prefs}
      onChangeOrder={session.setOrder}
      onChangeSubset={session.setSubset}
      onStart={session.start}
      onClearMarks={session.askToClearMarks}
    />
  );
}
