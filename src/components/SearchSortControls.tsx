import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SearchField } from '@/components/SearchField';
import { FilterMenuButton, type FilterMenuOption } from '@/components/FilterMenuButton';
import { color, font, space } from '@/theme/theme';

export type ListSort = 'newest' | 'oldest';

const DEFAULT_OPTIONS: ReadonlyArray<FilterMenuOption<ListSort>> = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
];

type CommonProps = {
  searchText: string;
  searchPlaceholder: string;
  /** "36 exams", "3 of 36 exams": the order is added after it. */
  countText: string;
  /** What a screen reader says for the count, without the order (that is added): "3 of 36 exams". Defaults to `countText`. */
  countSpokenText?: string;
  /** False while the count is still changing (rows arriving), so a screen reader waits for the settled one. Default true. */
  isCountAnnounced?: boolean;
  /** What the menu says it sorts by: "SORT BY DATE TAKEN". */
  sortMenuTitle: string;
  onChangeSearch: (text: string) => void;
  /** Drawn between the search row and the count line: a status filter. */
  belowSearch?: React.ReactNode;
};

type DefaultSortProps = CommonProps & { sort: ListSort; sortOptions?: undefined; onChangeSort: (sort: ListSort) => void };
type CustomSortProps<Sort extends string> = CommonProps & { sort: Sort; sortOptions: ReadonlyArray<FilterMenuOption<Sort>>; onChangeSort: (sort: Sort) => void };

/**
 * The search with the filter button beside it (gradely-app's Exams filter row),
 * and under them how many match and in which order. The button opens a small
 * menu from itself to pick the order: Newest or Oldest first unless `sortOptions`
 * names others. One bar for every searchable list: Topics, Exams, Points History.
 */
export function SearchSortControls<Sort extends string = ListSort>(props: DefaultSortProps | CustomSortProps<Sort>) {
  const { sort, searchText, searchPlaceholder, countText, countSpokenText, isCountAnnounced = true, sortMenuTitle, onChangeSearch, belowSearch } = props;
  // The two prop shapes pair `sort`, `sortOptions` and `onChangeSort` on one value type, which the callers' types
  // already guarantee; inside, they are read as plain strings.
  const options = (props.sortOptions ?? DEFAULT_OPTIONS) as ReadonlyArray<FilterMenuOption<string>>;
  const onChangeSort = props.onChangeSort as (sort: string) => void;
  const current = options.find((option) => option.value === sort) ?? options[0];
  const sortName = current.label.toLowerCase();
  return (
    <View>
      <View style={styles.filterRow}>
        <SearchField value={searchText} onChangeText={onChangeSearch} placeholder={searchPlaceholder} style={styles.search} />
        <FilterMenuButton
          value={current.value}
          options={options}
          menuTitle={sortMenuTitle}
          buttonLabel={`Sort: ${current.label}`}
          buttonHint="Opens the sort choices"
          onChange={onChangeSort}
        />
      </View>
      {belowSearch != null && <View style={styles.belowSearch}>{belowSearch}</View>}
      <Text
        style={styles.count}
        accessibilityLiveRegion={isCountAnnounced ? 'polite' : 'none'}
        accessibilityLabel={countSpokenText === undefined ? undefined : `${countSpokenText}, sorted by ${sortName}`}
      >
        {`${countText} · ${sortName}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // gradely-app's Exams `filterRow` and `search`.
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: space.gutter, marginBottom: 12 },
  search: { flex: 1, marginHorizontal: 0, marginBottom: 0 },
  // gradely-app's Exams `sortRow` and `sortBar`: the segmented control fills the row.
  belowSearch: { flexDirection: 'row', paddingHorizontal: space.gutter, marginBottom: 12 },
  count: { fontFamily: font.mono, fontSize: 11, color: color.inkMuted, paddingHorizontal: space.gutter, marginBottom: 6 },
});
