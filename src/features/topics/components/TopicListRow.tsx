import React from 'react';
import type { TopicListItem } from '@/db/records';
import { TourTarget } from '@/features/tour/TourTarget';
import { TopicRow } from './TopicRow';

type Props = {
  topic: TopicListItem;
  /** The id of the topic the list shows first, or undefined while there is none. */
  firstTopicId: string | undefined;
  onOpen: (topicId: string) => void;
};

/**
 * A row of the Topics list. The tour points at the first one (Show me for Questions, Import and Flashcards), so that
 * row is wrapped. Which row is first comes from the topic's id, not from the row's `index`: a list that recycles its
 * cells can hand a cell its index late, and the tour must light the row the person sees first.
 */
export function TopicListRow({ topic, firstTopicId, onOpen }: Props) {
  const row = <TopicRow topic={topic} onOpen={onOpen} />;
  return topic.id === firstTopicId ? <TourTarget id="topics.firstRow">{row}</TourTarget> : row;
}
