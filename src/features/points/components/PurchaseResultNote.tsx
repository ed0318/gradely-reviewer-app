import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { InfoNote } from '@/components/InfoNote';
import { Note } from '@/components/Note';
import { formatPoints, UNITS_PER_POINT } from '@/lib/pointUnits';
import { color, font } from '@/theme/theme';
import { describeSendable } from '../hubView';
import { describePoints } from '../pointWords';
import type { PurchaseView } from '../hooks/useBuyPoints';

type Props = { purchase: PurchaseView; balanceUnits: number | null; sendableUnits: number | null; onCheckAgain: () => void; onDismiss: () => void };

/** What happened to the purchase, in plain words, above the Buy button. Nothing while idle or working. */
export function PurchaseResultNote({ purchase, balanceUnits, sendableUnits, onCheckAgain, onDismiss }: Props) {
  switch (purchase.kind) {
    case 'added':
      return (
        <View style={styles.root}>
          <Text style={styles.success} accessibilityLiveRegion="polite" accessibilityRole="alert">
            {describePoints(purchase.addedUnits)} added.{balanceUnits === null ? '' : ` You now have ${formatPoints(balanceUnits)}.`}
            {sendableUnits === null || sendableUnits < UNITS_PER_POINT ? '' : ` ${describeSendable(sendableUnits)}.`}
          </Text>
          <Button label="Done" variant="quiet" onPress={onDismiss} />
        </View>
      );
    case 'pending':
      return (
        <View style={styles.root}>
          <Note
            tone="neutral"
            icon="clock"
            text="Payment received. Your points are on the way. This can take a minute, and you will not be charged again."
            actions={[{ label: purchase.isChecking ? 'Checking…' : 'Check again', onPress: purchase.isChecking ? () => undefined : onCheckAgain }]}
          />
        </View>
      );
    case 'offline':
      return (
        <View style={styles.root}>
          <InfoNote icon="wifi" tone="danger" text="You're offline. Nothing was bought. Connect to the internet and try again." />
        </View>
      );
    case 'failed':
      return (
        <View style={styles.root}>
          <InfoNote icon="error" tone="danger" text={purchase.message} />
        </View>
      );
    default:
      return null;
  }
}

const styles = StyleSheet.create({
  root: { gap: 8, paddingTop: 8, paddingBottom: 4 },
  success: { fontFamily: font.rowTitle, fontSize: 14, lineHeight: 20, color: color.ok },
});
