import { useMemo } from 'react';
import { useLocalQuery } from '@/lib/query';
import { questionsFlashcardsKey } from '@/features/questions/queries';
import { readFlashcardDeck, type FlashcardDeck } from '../deckQueries';

export type FlashcardData = { status: 'loading' } | { status: 'error' } | FlashcardDeck;

/**
 * Reads what the deck needs: the topic, every one of its questions (2 queries; a topic holds
 * at most 100, though an older one may hold more) and the saved marks and choices. The local database and files are the source, so
 * this works with no network. Read when the deck opens; only a save to the topic's questions
 * or name marks it stale.
 */
export function useFlashcardData(topicId: string) {
  const { data: deck, error, isFetching, refetch } = useLocalQuery({
    queryKey: questionsFlashcardsKey(topicId),
    queryFn: (signal) => readFlashcardDeck(topicId, signal),
  });
  const data = useMemo<FlashcardData>(() => deck ?? (error !== null && !isFetching ? { status: 'error' } : { status: 'loading' }), [deck, error, isFetching]);
  return { data, retry: refetch };
}
