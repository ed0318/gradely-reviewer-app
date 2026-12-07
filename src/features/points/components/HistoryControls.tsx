import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SearchField } from '@/components/SearchField';
import { color, font, space } from '@/theme/theme';
import type { HistorySort } from '../hooks/usePointsHistory';
import { HistorySortButton } from './HistorySortButton';

type Props = {
  sort: HistorySort;
  searchText: string;
  countText: string;
  onChangeSort: (sort: HistorySort) => void;
  onChangeSearch: (text: string) => void;
};

/** The search with the sort button beside it (gradely-app's Exams filter row), and how many entries match in which order. */
export function HistoryControls({ sort, searchText, countText, onChangeSort, onChangeSearch }: Props) {
  return (
    <View>
      <View style={styles.filterRow}>
        <SearchField value={searchText} onChangeText={onChangeSearch} placeholder="Search exams and names" style={styles.search} />
        <HistorySortButton sort={sort} onChangeSort={onChangeSort} />
      </View>
      <Text style={styles.count} accessibilityLiveRegion="polite">
        {`${countText} · ${sort === 'newest' ? 'newest' : 'oldest'} first`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // gradely-app's Exams `filterRow` and `search`.
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: space.gutter, marginBottom: 12 },
  search: { flex: 1, marginHorizontal: 0, marginBottom: 0 },
  count: { fontFamily: font.mono, fontSize: 11, color: color.inkMuted, paddingHorizontal: space.gutter, marginBottom: 6 },
});
