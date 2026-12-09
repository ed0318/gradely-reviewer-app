import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { color, font } from '@/theme/theme';
import type { PagingSummary } from '@/lib/paging';
import { PagerButton } from '@/components/PagerButton';

/**
 * "Prev   Page 1 of 3 · 1–10 of 23   Next" at the foot of a table (an exam's attempts, the points history). On a pushed screen (no tab bar under it) pass the
 * bottom safe-area inset in `style`, so the buttons sit above the home indicator.
 */
export function TablePager({ paging, onPrevious, onNext, style }: { paging: PagingSummary; onPrevious: () => void; onNext: () => void; style?: ViewStyle }) {
  return (
    <View style={[styles.root, style]}>
      <PagerButton label="Prev" direction="previous" isDisabled={!paging.hasPrevious} onPress={onPrevious} />
      <Text style={styles.status} accessibilityRole="summary" accessibilityLiveRegion="polite">
        Page <Text style={styles.pageNumber}>{paging.pageIndex + 1}</Text> of {paging.pageCount} · {paging.rangeText}
      </Text>
      <PagerButton label="Next" direction="next" isDisabled={!paging.hasNext} onPress={onNext} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 8, paddingHorizontal: 12, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.paper },
  status: { flexShrink: 1, textAlign: 'center', fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted },
  pageNumber: { fontFamily: font.monoStrong, color: color.ink },
});
