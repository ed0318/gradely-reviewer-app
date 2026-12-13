import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { color, space } from '@/theme/theme';
import { TourTarget } from '@/features/tour/TourTarget';
import { describeFooter } from '../examDetailText';
import type { FooterAction } from '../examDetailView';
import type { ExamFlashcardEntry } from '../examFlashcardEntry';
import { PricePill } from './PricePill';
import { StudyTopicFlashcardsButton } from './StudyTopicFlashcardsButton';

type Props = {
  footer: FooterAction;
  /** A charge is running: the button shows its spinner and waits. */
  isBusy: boolean;
  /** Continue, Start and Start now. */
  onOpenAttempt: (attemptId: string) => void;
  onRetake: () => void;
  /** The topic's flashcards, offered under Start and Start now; null draws nothing. */
  flashcardEntry: ExamFlashcardEntry | null;
  onStudyFlashcards: (entry: ExamFlashcardEntry) => void;
};

/** The one primary action, in the footer position Results uses: Continue, Start, Start now or Retake (with its price), then the flashcards button when offered. None while the exam waits for internet. */
export function ExamDetailFooter({ footer, isBusy, onOpenAttempt, onRetake, flashcardEntry, onStudyFlashcards }: Props) {
  const text = describeFooter(footer);
  if (footer.kind === 'none' || text === null) return null;
  const isRetake = footer.kind === 'retake';
  return (
    <View style={styles.root}>
      <TourTarget id="examDetail.primary">
        <Button
          label={text.label}
          accessibilityLabel={text.accessibilityLabel}
          onPress={isRetake ? onRetake : () => onOpenAttempt(footer.attemptId)}
          isBusy={isBusy}
          leading={<Icon name={isRetake ? 'shuffle' : 'play'} size={18} color={color.onPrimary} />}
          trailing={text.price === null ? undefined : <PricePill text={text.price} />}
        />
      </TourTarget>
      {flashcardEntry !== null && <StudyTopicFlashcardsButton entry={flashcardEntry} onPress={onStudyFlashcards} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 6, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: space.footerBottom },
});
