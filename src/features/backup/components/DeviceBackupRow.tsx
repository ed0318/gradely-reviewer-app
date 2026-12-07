import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font } from '@/theme/theme';
import { formatBackupDay, formatBackupSize, parseBackupDate } from '../backupDates';
import type { BackupFile } from '../backupFiles';
import { FileButton } from './FileButton';

type Props = {
  file: BackupFile;
  isBusy: boolean;
  onRestore: (file: BackupFile) => void;
  onShare: (file: BackupFile) => void;
  onDelete: (file: BackupFile) => void;
};

/** One backup on this phone: its name, date, size and whose it is, with Restore, Share and Delete. */
export const DeviceBackupRow = React.memo(function DeviceBackupRow({ file, isBusy, onRestore, onShare, onDelete }: Props) {
  const createdAt = parseBackupDate(file.createdAt);
  const owner = file.isMine ? 'Locked to your account' : 'Another account';
  return (
    <View style={styles.row}>
      <Text style={styles.name} numberOfLines={1}>
        {file.name}
      </Text>
      <Text style={styles.meta}>
        {createdAt ? formatBackupDay(createdAt) : 'Date unreadable'} · {formatBackupSize(file.size)} · {owner}
      </Text>
      <View style={styles.actions}>
        <FileButton
          label="Restore"
          accessibilityLabel={`Restore ${file.name}`}
          accessibilityHint={file.isMine ? undefined : 'This backup belongs to another account.'}
          isOff={!file.isMine}
          isDisabled={!file.isMine || isBusy}
          onPress={() => onRestore(file)}
        />
        <FileButton label="Share" accessibilityLabel={`Share ${file.name}`} isDisabled={isBusy} onPress={() => onShare(file)} />
        <View style={styles.spacer} />
        <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${file.name}`} hitSlop={5} style={styles.delete} onPress={() => onDelete(file)}>
          <Icon name="delete" size={17} color={color.rust} />
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { paddingHorizontal: 18, paddingVertical: 14 },
  name: { fontFamily: font.mono, fontSize: 13.5, color: color.ink },
  meta: { fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12, alignItems: 'center' },
  spacer: { flex: 1 },
  delete: { width: 34, height: 34, borderRadius: 999, backgroundColor: color.rustTint, alignItems: 'center', justifyContent: 'center' },
});
