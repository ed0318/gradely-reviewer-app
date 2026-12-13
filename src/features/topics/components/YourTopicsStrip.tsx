import React, { useCallback } from 'react';
import { FlatList, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import type { TopicListItem } from '@/db/records';
import { Eyebrow } from '@/components/Eyebrow';
import { HomeSectionEmpty } from '@/components/HomeSectionEmpty';
import { HomeSectionReadError } from '@/components/HomeSectionReadError';
import { ShowAllLink } from '@/components/ShowAllLink';
import { space } from '@/theme/theme';
import { findStripCardWidth } from '../stripCardWidth';
import { TopicStripCard } from './TopicStripCard';

const keyOfTopic = (topic: TopicListItem) => topic.id;
const openAllTopics = () => router.navigate('/topics');

/**
 * "Your topics": the most recent few, side by side, with "Show all" for the
 * Topics tab. If the phone could not be read, a short note with Try again
 * stands in. With no topic yet, a small "No topics yet" card stands in and
 * "Show all" is dimmed. At most a handful are ever given to it, so a plain
 * horizontal list is enough (the Topics tab holds the long, recycling one).
 */
export function YourTopicsStrip({ topics, status, retry }: { topics: TopicListItem[]; status: 'ready' | 'error' | 'retrying'; retry: () => void }) {
  const openTopic = useCallback((topicId: string) => router.push({ pathname: '/topic/[id]', params: { id: topicId } }), []);
  // Narrow phones get slimmer cards so a sliver of the next one always shows: the strip scrolls sideways.
  const cardWidth = findStripCardWidth(useWindowDimensions().width - space.gutter * 2);
  const renderTopic = useCallback(({ item }: { item: TopicListItem }) => <TopicStripCard topic={item} onOpen={openTopic} width={cardWidth} />, [openTopic, cardWidth]);
  const isEmpty = topics.length === 0;
  if (status === 'error' || status === 'retrying') {
    return (
      <View>
        <Eyebrow label="YOUR TOPICS" />
        <HomeSectionReadError message="Couldn't read your topics from this phone." isRetrying={status === 'retrying'} onRetry={retry} />
      </View>
    );
  }
  return (
    <View>
      <Eyebrow label="YOUR TOPICS" trailing={<ShowAllLink onPress={openAllTopics} accessibilityLabel="Show all topics" disabled={isEmpty} />} />
      {isEmpty ? (
        <HomeSectionEmpty icon="topics" title="No topics yet" body="Make a topic above and it shows up here." />
      ) : (
        <FlatList data={topics} renderItem={renderTopic} keyExtractor={keyOfTopic} horizontal showsHorizontalScrollIndicator={false} ItemSeparatorComponent={Gap} />
      )}
    </View>
  );
}

const Gap = () => <View style={{ width: 10 }} />;
