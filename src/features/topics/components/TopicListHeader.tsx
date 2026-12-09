import React, { type ComponentProps } from 'react';
import { View } from 'react-native';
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
      <StudyWithFlashcardsButton questionCount={questionCount} onPress={onStudyWithFlashcards} />
      <TopicQuestionControls questionCount={questionCount} {...controls} />
    </View>
  );
}
