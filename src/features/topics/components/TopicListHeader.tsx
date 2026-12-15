import React, { type ComponentProps } from 'react';
import { View } from 'react-native';
import { TourTarget } from '@/features/tour/TourTarget';
import { StudyWithFlashcardsButton } from '@/features/flashcards/components/StudyWithFlashcardsButton';
import { MakeExamFromTopicButton } from './MakeExamFromTopicButton';
import { SeeTopicProgressLink } from './SeeTopicProgressLink';
import { TopicQuestionControls } from './TopicQuestionControls';

type Props = {
  questionCount: number;
  onMakeExam: () => void;
  onStudyWithFlashcards: () => void;
  /** Exams made from this topic: the See progress link shows when there is one. */
  examCount: number;
  onSeeProgress: () => void;
  controls: Omit<ComponentProps<typeof TopicQuestionControls>, 'questionCount'>;
};

/**
 * Over the question list: the two prominent actions, the quiet See progress link, then the search with the type filter.
 * An empty topic draws none of them (its empty state leads with Write a question and Import), only the tour wrapper, which stays mounted.
 */
export function TopicListHeader({ questionCount, onMakeExam, onStudyWithFlashcards, examCount, onSeeProgress, controls }: Props) {
  const hasQuestions = questionCount > 0;
  return (
    <View>
      {hasQuestions && <MakeExamFromTopicButton onPress={onMakeExam} />}
      {/* The tour points at Study with flashcards only while it can be tapped; with no questions Show me lights the empty topic's actions instead. The wrapper stays either way, so it is not remounted when the first question is added. */}
      <TourTarget id="topic.flashcards" isEnabled={hasQuestions}>
        {hasQuestions && <StudyWithFlashcardsButton questionCount={questionCount} onPress={onStudyWithFlashcards} />}
      </TourTarget>
      {hasQuestions && <SeeTopicProgressLink examCount={examCount} onPress={onSeeProgress} />}
      {hasQuestions && <TopicQuestionControls questionCount={questionCount} {...controls} />}
    </View>
  );
}
