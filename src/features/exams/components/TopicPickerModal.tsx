import React, { useCallback } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { SearchField } from '@/components/SearchField';
import type { TopicListItem } from '@/db/records';
import { useTopicsSearchList } from '@/features/topics/hooks/useTopicsSearchList';
import { color, font, space } from '@/theme/theme';
import { TopicChoiceRow } from './TopicChoiceRow';

const keyOfTopic = (topic: TopicListItem) => topic.id;

/** "Change": every topic on the phone, searched by name as gradely-app's pickers are. Android's back closes it. */
export function TopicPickerModal({ visible, onChoose, onClose }: { visible: boolean; onChoose: (topicId: string) => void; onClose: () => void }) {
  const topics = useTopicsSearchList();
  const handleChoose = useCallback(
    (topicId: string) => {
      onChoose(topicId);
      onClose();
    },
    [onChoose, onClose],
  );
  const renderTopic = useCallback(({ item }: { item: TopicListItem }) => <TopicChoiceRow topic={item} onChoose={handleChoose} />, [handleChoose]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.root}>
        <View style={styles.header}>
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
              <FlashList data={topics.topics} renderItem={renderTopic} keyExtractor={keyOfTopic} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.list} />
            )}
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.gutter, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: color.line },
  title: { fontFamily: font.title, fontSize: 24, color: color.ink },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  // SearchField carries the gutter and its 44pt height; the gap above it separates it from the header rule.
  search: { marginTop: 12 },
  noMatches: { paddingVertical: 32, paddingHorizontal: space.gutter, textAlign: 'center', fontFamily: font.uiRegular, fontSize: 14, color: color.inkMuted },
  list: { padding: space.gutter },
});
