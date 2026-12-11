import React from 'react';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { color } from '@/theme/theme';
import { describeFlashcardEntry } from '../examDetailText';
import type { ExamFlashcardEntry } from '../examFlashcardEntry';

type Props = { entry: ExamFlashcardEntry; onPress: (entry: ExamFlashcardEntry) => void };

/** Under Start / Start now on the exam detail. Outlined, so starting stays the one primary action. Free and offline: no price, no points. */
export function StudyTopicFlashcardsButton({ entry, onPress }: Props) {
  const text = describeFlashcardEntry(entry);
  return (
    <Button
      label={text.label}
      variant="outline"
      accessibilityLabel={text.accessibilityLabel}
      onPress={() => onPress(entry)}
      leading={<Icon name="gallery" size={18} color={color.primary} />}
    />
  );
}
