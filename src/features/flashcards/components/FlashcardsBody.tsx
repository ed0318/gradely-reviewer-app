import React from 'react';
import { EmptyState } from '@/components/EmptyState';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import type { FlashcardData } from '../hooks/useFlashcardData';
import { FlashcardsSession } from './FlashcardsSession';
import { FlashcardsSkeleton } from './FlashcardsSkeleton';

type Props = { data: FlashcardData; onRetry: () => void };

/** Everything under the header: loading, a read error, a missing or empty topic, or the cards. */
export function FlashcardsBody({ data, onRetry }: Props) {
  switch (data.status) {
    case 'loading':
      return <FlashcardsSkeleton />;
    case 'error':
      return <EmptyStateWithAction icon="error" title="Could not read the questions" subtitle="Something went wrong reading them from this phone." actionLabel="Try again" onAction={onRetry} />;
    case 'missing':
      return <EmptyState icon="topics" title="Topic not found" subtitle="It may have been deleted." />;
    case 'ready':
      if (data.questions.length === 0) return <EmptyState icon="topics" title="No questions yet" subtitle="Add a question to this topic, then come back." />;
      return <FlashcardsSession topicId={data.topic.id} topicTitle={data.topic.title} questions={data.questions} initial={data.state} />;
  }
}
