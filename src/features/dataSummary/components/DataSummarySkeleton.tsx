import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Bone } from '@/components/Bone';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { space } from '@/theme/theme';

const ROWS_PER_CARD = [3, 3];

/** The Data summary while its read is out: two cards of rows 50 high, the height the real rows have. */
export function DataSummarySkeleton() {
  return (
    <View accessible accessibilityLabel="Reading your data" accessibilityState={{ busy: true }}>
      {ROWS_PER_CARD.map((rowCount, card) => (
        <View key={card} style={styles.group}>
          <Bone width={110} height={10} style={styles.eyebrow} />
          <Card>
            {Array.from({ length: rowCount }, (_, row) => (
              <React.Fragment key={row}>
                {row > 0 && <Divider />}
                <View style={styles.row}>
                  <Bone width="40%" height={12} />
                  <Bone width={28} height={12} />
                </View>
              </React.Fragment>
            ))}
          </Card>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { marginBottom: space.section },
  eyebrow: { marginBottom: 12 },
  row: { height: 50, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
