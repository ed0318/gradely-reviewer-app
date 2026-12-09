import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Note } from '@/components/Note';
import { usePendingCharges } from '@/features/exams/hooks/usePendingCharges';
import { color, font } from '@/theme/theme';
import { WAITING_SUB_OFFLINE, describeStatusCard, describeWaitingRetry } from '../examDetailText';

/**
 * The latest attempt is saved on this phone, waiting for internet to be charged: a warn note with the pending-charges
 * Try again. It reads the pending charges itself, so the detail does so only when this card shows. `isBusy` is a
 * charge for this exam running: Try again is not offered then, unless the word says it is already trying.
 */
export function ExamWaitingCard({ isBusy }: { isBusy: boolean }) {
  const { isRetrying, isStillOffline, retryNow } = usePendingCharges();
  const text = describeStatusCard({ kind: 'charging' });
  const actions = isBusy && !isRetrying ? [] : [{ label: describeWaitingRetry(isRetrying), onPress: isRetrying ? () => undefined : () => void retryNow() }];
  return (
    <View style={styles.root}>
      <Text style={styles.eyebrow}>{text.eyebrow}</Text>
      <Note tone="warn" icon="wifi" text={`${text.main} ${isStillOffline ? WAITING_SUB_OFFLINE : text.sub}`} actions={actions} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 6 },
  eyebrow: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 0.9, color: color.clay },
});
