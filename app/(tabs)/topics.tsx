import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { EmptyState } from '@/components/EmptyState';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import { PrimaryPill } from '@/components/PrimaryPill';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TourTarget } from '@/features/tour/TourTarget';
import { SearchSortControls } from '@/components/SearchSortControls';
import type { TopicListItem } from '@/db/records';
import { scaledControl } from '@/layout/tabletScale';
import { NewTopicDialog } from '@/features/topics/components/NewTopicDialog';
import { TopicListFooter } from '@/features/topics/components/TopicListFooter';
import { TopicListSkeleton } from '@/features/topics/components/TopicListSkeleton';
import { TopicRow } from '@/features/topics/components/TopicRow';
import { useTopicsSearchList } from '@/features/topics/hooks/useTopicsSearchList';
import { color, font, space } from '@/theme/theme';

const keyOfTopic = (topic: TopicListItem) => topic.id;

/** Topics: every topic on this phone, searched by name, newest or oldest edit first. Making one is free and needs no connection. */
export default function TopicsScreen() {
  const list = useTopicsSearchList();
  const [isNewTopicOpen, setIsNewTopicOpen] = useState(false);

  const openTopic = useCallback((topicId: string) => router.push({ pathname: '/topic/[id]', params: { id: topicId } }), []);
  const renderTopic = useCallback(({ item }: { item: TopicListItem }) => <TopicRow topic={item} onOpen={openTopic} />, [openTopic]);
  const openNewTopic = useCallback(() => setIsNewTopicOpen(true), []);
  const closeNewTopic = useCallback(() => setIsNewTopicOpen(false), []);

  // Everything is read at once, so the end of the list is always the end.
  const footer = <TopicListFooter isExhausted count={list.topics.length} />;

  return (
    <Screen>
      <ScreenHeader eyebrow="TOPICS" title="Topics" action={
          <TourTarget id="topics.new">
            <PrimaryPill label="New topic" icon="add" onPress={openNewTopic} />
          </TourTarget>
        } />
      {list.status === 'loading' && <TopicListSkeleton />}
      {list.status === 'error' && (
        <EmptyStateWithAction icon="error" title="Couldn't read your topics" subtitle="Something went wrong reading them from this phone." actionLabel="Try again" onAction={list.retry} />
      )}
      {list.hasNoTopics && (
        <View style={styles.block}>
          <EmptyState icon="topics" title="No topics yet" subtitle="A topic is a set of questions you write. It is free, and it stays on this phone." />
          <View style={styles.emptyAction}>
            <PrimaryPill label="New topic" icon="add" tone="navy" style={styles.actionPill} onPress={openNewTopic} />
          </View>
        </View>
      )}
      {list.status === 'ready' && !list.hasNoTopics && (
        <>
          <SearchSortControls
            sort={list.sort}
            searchText={list.searchText}
            searchPlaceholder="Search topics"
            countText={list.countText}
            sortMenuTitle="SORT BY LAST EDIT"
            onChangeSort={list.setSort}
            onChangeSearch={list.setSearchText}
          />
          {list.hasNoMatches ? (
            <Text style={styles.noMatches}>{`Nothing matches “${list.searchTerm}”.`}</Text>
          ) : (
            <FlashList data={list.topics} renderItem={renderTopic} keyExtractor={keyOfTopic} contentContainerStyle={styles.listContent} ListFooterComponent={footer} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} />
          )}
        </>
      )}
      <NewTopicDialog visible={isNewTopicOpen} onClose={closeNewTopic} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listContent: { paddingHorizontal: space.gutter, paddingBottom: 24 },
  block: { flex: 1 },
  emptyAction: { alignItems: 'center', paddingBottom: 48, marginTop: -16 },
  actionPill: { height: scaledControl(46) },
  noMatches: { paddingVertical: 32, paddingHorizontal: space.gutter, textAlign: 'center', fontFamily: font.uiRegular, fontSize: 14, color: color.inkMuted },
});
