import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { SearchField } from '@/components/SearchField';
import type { TopicListItem } from '@/db/records';
import type { useTopicsSearchList } from '@/features/topics/hooks/useTopicsSearchList';
import { useSystemInsets } from '@/layout/useLayout';
import { color, font, space } from '@/theme/theme';

const keyOfTopic = (topic: TopicListItem) => topic.id;

type Props = {
  topics: ReturnType<typeof useTopicsSearchList>;
  renderTopic: (info: { item: TopicListItem }) => React.ReactElement;
  onClose: () => void;
};

/**
 * What the topic picker shows. It reads the insets of the window it is in: a Modal is a window of its own,
 * outside `Screen`, so on Android (edge to edge) nothing else keeps the title below the status bar or the
 * last topic above the navigation bar. A pageSheet on iOS sits inside the safe area already, so it adds none.
 */
export function TopicPickerContent({ topics, renderTopic, onClose }: Props) {
  const insets = useSystemInsets();
  const top = Platform.OS === 'android' ? insets.top : 0;
  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: top + 14 }]}>
        <Text style={styles.title} accessibilityRole="header">
          Choose a topic
        </Text>
        <Pressable onPress={onClose} hitSlop={8} style={styles.close} accessibilityRole="button" accessibilityLabel="Close">
          <Icon name="close" size={22} color={color.ink} />
        </Pressable>
      </View>
      {topics.status === 'error' ? (
        <EmptyState icon="error" title="Couldn't read your topics" subtitle="Close this and try again." />
      ) : topics.hasNoTopics ? (
        <EmptyState icon="topics" title="No topics yet" subtitle="Make a topic and add questions first." />
      ) : (
        <>
          {topics.status === 'ready' && <SearchField value={topics.searchText} onChangeText={topics.setSearchText} placeholder="Search topics" style={styles.search} />}
          {topics.hasNoMatches ? (
            <Text style={styles.noMatches}>{`Nothing matches “${topics.searchTerm}”.`}</Text>
          ) : (
            <FlashList
              data={topics.topics}
              renderItem={renderTopic}
              keyExtractor={keyOfTopic}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + space.gutter }]}
            />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.gutter, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: color.line },
  title: { fontFamily: font.title, fontSize: 24, color: color.ink },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  // SearchField carries the gutter and its 44pt height; the gap above it separates it from the header rule.
  search: { marginTop: 12 },
  noMatches: { paddingVertical: 32, paddingHorizontal: space.gutter, textAlign: 'center', fontFamily: font.uiRegular, fontSize: 14, color: color.inkMuted },
  list: { padding: space.gutter },
});
