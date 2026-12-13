import React, { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Eyebrow } from '@/components/Eyebrow';
import type { NoticeRecord } from '@/db/records';
import { space } from '@/theme/theme';
import type { NoticeListItem } from '../noticeItems';
import { NoticeRow } from './NoticeRow';

const keyOfItem = (item: NoticeListItem) => item.key;
const typeOfItem = (item: NoticeListItem) => item.type;

/** The day cards: a label per day, then that day's rows. Virtualized; a search or Clear all swaps the data in place. */
export function NoticeList({ items, search, onOpen }: { items: NoticeListItem[]; search: string; onOpen: (notice: NoticeRecord) => void }) {
  const renderItem = useCallback(
    ({ item }: { item: NoticeListItem }) =>
      item.type === 'day' ? (
        <View style={styles.day}>
          <Eyebrow label={item.label.toUpperCase()} />
        </View>
      ) : (
        <NoticeRow notice={item.notice} time={item.time} search={search} isFirst={item.isFirst} isLast={item.isLast} onPress={onOpen} />
      ),
    [search, onOpen],
  );
  return (
    <FlashList
      data={items}
      keyExtractor={keyOfItem}
      getItemType={typeOfItem}
      renderItem={renderItem}
      keyboardShouldPersistTaps="handled"
      // Off: a search removes rows above the ones on screen, and holding those in place left a gap under the search.
      maintainVisibleContentPosition={{ disabled: true }}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.list}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 32 },
  // Clear of the page, so the ruled lines run on behind it.
  day: { paddingHorizontal: space.gutter },
});
