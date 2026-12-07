import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { formatPoints } from '@/lib/pointUnits';
import { color, font, space } from '@/theme/theme';

/** The top of History: "Points you can use", the balance, and Get more points, in a ruled card as on the Points tab. */
export function BalanceHeader({ balanceUnits, onGetPoints }: { balanceUnits: number | null; onGetPoints: () => void }) {
  const amount = balanceUnits === null ? '–' : formatPoints(balanceUnits);
  return (
    <View style={styles.wrap}>
      <Card style={styles.card}>
        <View accessible accessibilityLabel={`Points you can use: ${amount}`}>
          <Text style={styles.eyebrow}>POINTS YOU CAN USE</Text>
          <Text style={styles.amount} numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {amount}
          </Text>
        </View>
        <Button label="Get more points" onPress={onGetPoints} style={styles.button} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space.gutter, marginBottom: space.section },
  card: { padding: 18, gap: 14 },
  eyebrow: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 1, color: color.inkMuted },
  amount: { fontFamily: font.title, fontSize: 38, letterSpacing: -0.8, color: color.ink, marginTop: 4 },
  button: { minHeight: 52 },
});
