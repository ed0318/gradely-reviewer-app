import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Note } from '@/components/Note';
import { PENDING_CHARGE_DETAIL } from '../pendingChargeText';
import type { usePendingCharges } from '../hooks/usePendingCharges';

/**
 * "1 exam is waiting for internet." An exam saved while offline is made, and its
 * points taken once, the next time the server is reached; this lets the student
 * do that now. The same key is sent every time, so it never charges twice.
 */
export function PendingChargesNote({ pending, style }: { pending: ReturnType<typeof usePendingCharges>; style?: ViewStyle }) {
  if (pending.count === 0 && pending.notices.length === 0) return null;
  const words = pending.count === 1 ? '1 exam is waiting for internet.' : `${pending.count} exams are waiting for internet.`;
  const detail = pending.isStillOffline ? 'Still no answer from the server. Try again later.' : PENDING_CHARGE_DETAIL;
  return (
    <View style={[styles.root, style]}>
      {pending.notices.map((notice) => (
        <Note key={notice.id} tone="danger" icon="error" text={notice.text} actions={[{ label: 'Got it', onPress: () => pending.dismissNotice(notice.id) }]} />
      ))}
      {pending.count > 0 && (
        <Note
          tone="warn"
          icon="wifi"
          text={`${words} ${detail}`}
          actions={[{ label: pending.isRetrying ? 'Trying…' : 'Try again', onPress: () => void (pending.isRetrying ? undefined : pending.retryNow()) }]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ root: { gap: 8 } });
