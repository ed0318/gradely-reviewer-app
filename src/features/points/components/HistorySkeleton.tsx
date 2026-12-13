import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Bone } from '@/components/Bone';
import { color, space } from '@/theme/theme';

const HISTORY_ROWS = [0, 1, 2, 3, 4];

/** Point history while its first page is being read: five bones the height of a history row. */
export function HistorySkeleton() {
  return (
    <View style={styles.root} accessible accessibilityLabel="Loading your history" accessibilityState={{ busy: true }}>
      {HISTORY_ROWS.map((row) => (
        <View key={row} style={styles.row}>
          <Bone width={32} height={32} />
          <View style={styles.text}>
            <Bone width="52%" height={12} />
            <Bone width="30%" height={9} />
          </View>
          <Bone width={44} height={12} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: space.gutter, paddingTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: color.rule },
  text: { flex: 1, gap: 7 },
});
