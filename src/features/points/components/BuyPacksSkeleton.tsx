import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Bone } from '@/components/Bone';
import { color, radius, space } from '@/theme/theme';

const PACK_ROWS = [0, 1, 2];

/** Buy points while the packs are being read: the balance row, then three bones the height of a pack row. */
export function BuyPacksSkeleton() {
  return (
    <View style={styles.root} accessible accessibilityLabel="Loading points packs" accessibilityState={{ busy: true }}>
      <View style={styles.balanceRow}>
        <Bone width={64} height={10} />
        <Bone width={72} height={18} />
      </View>
      {PACK_ROWS.map((row) => (
        <View key={row} style={styles.pack}>
          <Bone width={22} height={22} />
          <Bone width="38%" height={14} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: space.gutter, gap: 10 },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  pack: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58, paddingHorizontal: 16, borderRadius: radius.field, borderWidth: 1, borderColor: color.line },
});
