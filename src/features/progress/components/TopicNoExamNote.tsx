import React from 'react';
import { useTopicSummary } from '@/features/topics/hooks/useTopicSummary';
import { formatNoFinishedExamNote } from '../progressTopicLink';
import { SpokenInfoNote } from './SpokenInfoNote';

/**
 * Above the TOPIC field when the Topic screen sent Progress to a topic with no finished exam: it says so, and that
 * all topics are shown. A live region says it on Android; iOS needs the announcement. The topic's title comes from the
 * topic screen's own read, which only runs while this note is on screen.
 */
export function TopicNoExamNote({ topicId }: { topicId: string }) {
  const { state } = useTopicSummary(topicId);
  if (state.status === 'loading') return null;
  return <SpokenInfoNote text={formatNoFinishedExamNote(state.status === 'ready' ? state.topic.title : null)} />;
}
