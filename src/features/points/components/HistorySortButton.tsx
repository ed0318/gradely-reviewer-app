import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, radius } from '@/theme/theme';
import { IOS, IOS_DIM, PRESS_CLIP, RIPPLE } from '@/theme/press';
import type { HistorySort } from '../hooks/usePointsHistory';

type Props = {
  sort: HistorySort;
  onChangeSort: (sort: HistorySort) => void;
};

/** The square beside the search field: flips Newest ↔ Oldest. The count line under it says which. */
export function HistorySortButton({ sort, onChangeSort }: Props) {
  const isNewestFirst = sort === 'newest';
  return (
    <Pressable
      onPress={() => onChangeSort(isNewestFirst ? 'oldest' : 'newest')}
      android_ripple={RIPPLE}
      style={({ pressed }) => [styles.button, IOS && pressed && IOS_DIM]}
      accessibilityRole="button"
      accessibilityLabel={`Sorted ${isNewestFirst ? 'newest' : 'oldest'} first. Change sort`}
    >
      <Icon name="filter" size={20} color={color.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Same height, fill and corners as SearchField, so the two read as one row.
  button: { ...PRESS_CLIP, width: 44, height: 44, borderRadius: radius.field, backgroundColor: color.field, alignItems: 'center', justifyContent: 'center' },
});
