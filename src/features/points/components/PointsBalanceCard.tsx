import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { Icon } from '@/components/Icon';
import { Row } from '@/components/Row';
import { CORNER_KEEPOUT, SeasonCorner } from '@/components/season/SeasonCorner';
import { formatPoints, pointWord, UNITS_PER_POINT } from '@/lib/pointUnits';
import { color, font } from '@/theme/theme';
import { describeSendable } from '../hubView';
import { formatClockTime } from '../pointWords';
import { BELOW_ZERO_NOTE, describeBalanceSpoken, isBalanceBelowZero } from '../refundWords';

type Props = {
  /** Null while nothing is known (no cache yet): a bar stands in for the number. */
  balanceUnits: number | null;
  sendableUnits: number | null;
  /** True when the last read failed for want of the internet: the numbers are the last known ones. */
  isOffline: boolean;
  /** When the balance was last reported (epoch ms). */
  checkedAt: number | null;
  onOpenHistory: () => void;
};

/** Mockup of the Points tab: the balance, what of it can be sent, and the way to History. */
export function PointsBalanceCard({ balanceUnits, sendableUnits, isOffline, checkedAt, onOpenHistory }: Props) {
  const amount = balanceUnits === null ? null : formatPoints(balanceUnits);
  // Below zero after a refund: the balance draws red and one note takes the place of the "you can send" line.
  const isBelowZero = isBalanceBelowZero(balanceUnits);
  const sendableLine = isBelowZero ? null : describeSendable(sendableUnits);
  const noteLine = isBelowZero ? BELOW_ZERO_NOTE : sendableLine;
  const spoken = balanceUnits === null ? 'Points unknown' : `${describeBalanceSpoken(balanceUnits)}.${noteLine ? ` ${noteLine}${noteLine.endsWith('.') ? '' : '.'}` : ''}`;
  return (
    <View style={styles.wrap}>
      <Card>
        <View style={styles.body}>
          <View accessible accessibilityLabel={spoken} style={styles.group}>
            <Text style={[styles.label, { paddingRight: CORNER_KEEPOUT.right }]}>Points you can use</Text>
            {amount === null ? (
              <View style={styles.skeleton} accessibilityLabel="Loading your points" />
            ) : (
              <View style={styles.amountRow}>
                <Text style={[styles.amount, isBelowZero && styles.amountBelowZero]} maxFontSizeMultiplier={1.3}>
                  {amount}
                </Text>
                <Text style={styles.unit}>{pointWord(Math.abs(balanceUnits ?? 0) / UNITS_PER_POINT)}</Text>
              </View>
            )}
            {isBelowZero ? <Text style={styles.belowZeroNote}>{BELOW_ZERO_NOTE}</Text> : sendableLine !== null && <Text style={styles.sendable}>{sendableLine}</Text>}
            {isOffline && (
              <View style={styles.offline}>
                <Icon name="wifi" size={15} color={color.inkMuted} />
                <Text style={styles.offlineText}>{checkedAt === null ? 'Offline' : `Offline · last checked ${formatClockTime(new Date(checkedAt).toISOString())}`}</Text>
              </View>
            )}
          </View>
        </View>
        <Divider />
        <Row title="History" showChevron minHeight={52} onPress={onOpenHistory} />
      </Card>
      {/* Hangs over the card's top right corner, outside the clipped box; only the label sits in that strip. Nothing in classic. */}
      <SeasonCorner />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'relative' },
  body: { padding: 18 },
  group: { gap: 4 },
  label: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 1, color: color.inkMuted, minHeight: 34, textTransform: 'uppercase' },
  amountRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 8 },
  amount: { fontFamily: font.title, fontSize: 38, letterSpacing: -0.8, color: color.ink },
  amountBelowZero: { color: color.rust },
  unit: { fontFamily: font.uiRegular, fontSize: 15, color: color.inkMuted },
  skeleton: { width: 120, height: 34, borderRadius: 6, backgroundColor: color.paper },
  sendable: { fontFamily: font.uiRegular, fontSize: 14, lineHeight: 20, color: color.inkMuted },
  belowZeroNote: { fontFamily: font.uiRegular, fontSize: 14, lineHeight: 20, color: color.rust },
  offline: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  offlineText: { fontFamily: font.uiRegular, fontSize: 13, color: color.inkMuted },
});
