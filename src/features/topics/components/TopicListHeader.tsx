import React, { type ComponentProps } from 'react';
import { View } from 'react-native';
import { TourTarget } from '@/features/tour/TourTarget';
import { StudyWithFlashcardsButton } from '@/features/flashcards/components/StudyWithFlashcardsButton';
import { MakeExamFromTopicButton } from './MakeExamFromTopicButton';
import { TopicQuestionControls } from './TopicQuestionControls';

type Props = {
  questionCount: number;
  onMakeExam: () => void;
  onStudyWithFlashcards: () => void;
  controls: Omit<ComponentProps<typeof TopicQuestionControls>, 'questionCount'>;
};

/** Over the question list: the two prominent actions, then the search with the type filter. */
export function TopicListHeader({ questionCount, onMakeExam, onStudyWithFlashcards, controls }: Props) {
  return (
    <View>
      <MakeExamFromTopicButton questionCount={questionCount} onPress={onMakeExam} />
      {/* The tour points at Study with flashcards only while it can be tapped; with no questions Show me lights Add question instead. The wrapper stays either way, so the button is not remounted when the first question is added. */}
      <TourTarget id="topic.flashcards" isEnabled={questionCount > 0}>
        <StudyWithFlashcardsButton questionCount={questionCount} onPress={onStudyWithFlashcards} />
      </TourTarget>
      <TopicQuestionControls questionCount={questionCount} {...controls} />
    </View>
  );
}
