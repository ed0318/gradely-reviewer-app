import React from 'react';
import { StyleSheet, View } from 'react-native';
import { InfoNote } from '@/components/InfoNote';

/** What a lock on a backup means, and what losing the key costs. */
export function BackupLockNotes() {
  return (
    <>
      <InfoNote
        tone="neutral"
        icon="lock"
        text="Backup files are locked to your account. Nobody can open one without signing in as you, and that includes anyone who finds the file."
      />
      <View style={styles.gap} />
      <InfoNote
        tone="danger"
        icon="error"
        text="Because the key lives on your account, losing access to it means losing every backup with it. Keep your sign-in safe."
      />
    </>
  );
}

const styles = StyleSheet.create({ gap: { height: 10 } });
