import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { FlashcardsBody } from '@/features/flashcards/components/FlashcardsBody';
import { useFlashcardData } from '@/features/flashcards/hooks/useFlashcardData';

const FLASHCARDS_BACK_LABEL: Record<string, string> = { exam: 'Exam', results: 'Results' };

/** Study a topic's questions as flip cards: free, and it works with no internet. Opened from the topic, or from a not-started exam (`from=exam`), or from Results (`from=results`), which only changes what Back says. */
export default function FlashcardsScreen() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const { data, retry } = useFlashcardData(id);
  return (
    <Screen>
      <PushedScreenHeader backLabel={FLASHCARDS_BACK_LABEL[from ?? ''] ?? 'Topic'} eyebrow="STUDY" title="Flashcards" />
      <FlashcardsBody data={data} onRetry={retry} />
    </Screen>
  );
}
