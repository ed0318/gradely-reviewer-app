import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { FlashcardsBody } from '@/features/flashcards/components/FlashcardsBody';
import { useFlashcardData } from '@/features/flashcards/hooks/useFlashcardData';

/** Study a topic's questions as flip cards: free, and it works with no internet. */
export default function FlashcardsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, retry } = useFlashcardData(id);
  return (
    <Screen>
      <PushedScreenHeader backLabel="Topic" eyebrow="STUDY" title="Flashcards" />
      <FlashcardsBody data={data} onRetry={retry} />
    </Screen>
  );
}
