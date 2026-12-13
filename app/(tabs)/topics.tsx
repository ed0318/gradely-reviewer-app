import React, { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { router } from 'expo-router';
import { EmptyState } from '@/components/EmptyState';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import { PrimaryPill } from '@/components/PrimaryPill';
import { PILL_HIT_SLOP } from '@/components/touchSlop';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TourScrollContext, useListScroller } from '@/features/tour/TourScrollContext';
import { TourTarget } from '@/features/tour/TourTarget';
import { SearchSortControls } from '@/components/SearchSortControls';
import type { TopicListItem } from '@/db/records';
import { scaledControl } from '@/layout/tabletScale';
import { NewTopicDialog } from '@/features/topics/components/NewTopicDialog';
import { TopicListFooter } from '@/features/topics/components/TopicListFooter';
import { TopicListSkeleton } from '@/features/topics/components/TopicListSkeleton';
import { TopicListRow } from '@/features/topics/components/TopicListRow';
import { useTopicsSearchList } from '@/features/topics/hooks/useTopicsSearchList';
import { color, font, space } from '@/theme/theme';

const keyOfTopic = (topic: TopicListItem) => topic.id;

/** Topics: every topic on this phone, searched by name, newest or oldest edit first. Making one is free and needs no connection. */
export default function TopicsScreen() {
  const list = useTopicsSearchList();
  const [isNewTopicOpen, setIsNewTopicOpen] = useState(false);
  // Show me takes the list back to its first row when the person had scrolled past it.
  const listRef = useRef<FlashListRef<TopicListItem>>(null);
  const tourScroller = useListScroller(listRef);

  const openTopic = useCallback((topicId: string) => router.push({ pathname: '/topic/[id]', params: { id: topicId } }), []);
  // The tour points at the first row (Show me for Questions, Import and Flashcards). It is the topic the list shows first,
  // told to the rows by id, and `extraData` makes the list draw its rows again when that topic changes.
  const firstTopicId = list.topics[0]?.id;
  const renderTopic = useCallback(({ item }: { item: TopicListItem }) => <TopicListRow topic={item} firstTopicId={firstTopicId} onOpen={openTopic} />, [firstTopicId, openTopic]);
  const openNewTopic = useCallback(() => setIsNewTopicOpen(true), []);
  const closeNewTopic = useCallback(() => setIsNewTopicOpen(false), []);
  const hasRows = list.status === 'ready' && !list.hasNoTopics;

  // Everything is read at once, so the end of the list is always the end, unless a read failed behind the rows held.
  const footer = <TopicListFooter isExhausted count={list.topics.length} hasMoreFailed={list.hasMoreFailed} onRetry={list.retry} />;

  return (
    <Screen>
      {/* One New topic at a time: while the list is empty (or loading, or failed) the button in the content is the only one.
          ScreenHeader keeps the action row's height with or without a pill, so the title does not move when it appears. */}
      <ScreenHeader eyebrow="TOPICS" title="Topics" action={hasRows ? (
          <TourTarget id="topics.new" hitSlop={PILL_HIT_SLOP}>
            <PrimaryPill label="New topic" icon="add" onPress={openNewTopic} />
          </TourTarget>
        ) : undefined} />
      {list.status === 'loading' && <TopicListSkeleton />}
      {list.status === 'error' && (
        <EmptyStateWithAction icon="error" title="Couldn't read your topics" subtitle="Something went wrong reading them from this phone." actionLabel="Try again" onAction={list.retry} />
      )}
      {list.hasNoTopics && (
        <View style={styles.block}>
          <EmptyState icon="topics" title="No topics yet" subtitle="A topic is a set of questions you write. It is free, and it stays on this phone." />
          <View style={styles.emptyAction}>
            <TourTarget id="topics.emptyNew" hitSlop={PILL_HIT_SLOP}>
              <PrimaryPill label="New topic" icon="add" tone="navy" style={styles.actionPill} onPress={openNewTopic} />
            </TourTarget>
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
            <TourScrollContext.Provider value={tourScroller}>
              <FlashList ref={listRef} data={list.topics} renderItem={renderTopic} extraData={firstTopicId} keyExtractor={keyOfTopic} contentContainerStyle={styles.listContent} ListFooterComponent={footer} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} />
            </TourScrollContext.Provider>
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
