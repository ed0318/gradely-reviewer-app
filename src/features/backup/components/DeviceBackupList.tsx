import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { Eyebrow } from '@/components/Eyebrow';
import { color, font, space } from '@/theme/theme';
import type { BackupFile } from '../backupFiles';
import { CLOUD_NAME } from '../cloudPlatform';
import { DeviceBackupRow } from './DeviceBackupRow';

type Props = {
  files: BackupFile[];
  /** Reading the list failed, so an empty list does not mean there are none. */
  hasReadError: boolean;
  /** The cloud is on, so an empty list means backups went straight up. */
  isCloudOn: boolean;
  isBusy: boolean;
  onRestore: (file: BackupFile) => void;
  onShare: (file: BackupFile) => void;
  onDelete: (file: BackupFile) => void;
};

function describeEmpty(hasReadError: boolean, isCloudOn: boolean): string {
  if (hasReadError) return "Couldn't read your backups. Try again.";
  return isCloudOn ? `No backups waiting on this phone. Online, they go straight to ${CLOUD_NAME}.` : 'No backups on this device yet.';
}

/** ON THIS DEVICE: the backups kept on this phone. A short list (the newest 3 of your own, plus any brought in), so it is drawn in full. */
export function DeviceBackupList({ files, hasReadError, isCloudOn, isBusy, onRestore, onShare, onDelete }: Props) {
  return (
    <>
      <Eyebrow label="ON THIS DEVICE" count={files.length} />
      {files.length === 0 ? (
        <Card style={styles.empty}>
          <Text style={styles.emptyNote}>{describeEmpty(hasReadError, isCloudOn)}</Text>
        </Card>
      ) : (
        <Card style={styles.card}>
          {files.map((file, index) => (
            <React.Fragment key={file.uri}>
              {index > 0 && <Divider />}
              <DeviceBackupRow file={file} isBusy={isBusy} onRestore={onRestore} onShare={onShare} onDelete={onDelete} />
            </React.Fragment>
          ))}
        </Card>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: space.section },
  empty: { padding: 20, marginBottom: space.section },
  emptyNote: { fontFamily: font.uiRegular, fontSize: 13, color: color.inkMuted, textAlign: 'center' },
});
