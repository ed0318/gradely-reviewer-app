import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { Eyebrow } from '@/components/Eyebrow';
import { Icon } from '@/components/Icon';
import type { AutoBackupSetting } from '@/db/records';
import { IOS, IOS_DIM, PRESS_CLIP, RIPPLE } from '@/theme/press';
import { color, font, space } from '@/theme/theme';
import { CLOUD_NAME, IS_IPHONE } from '../cloudPlatform';
import type { CloudStatus } from '../cloudStatus';
import type { BackupBusyKind } from '../hooks/useBackupBusy';
import type { CloudActions } from '../hooks/useCloudActions';
import { CloudConnectedPanel } from './CloudConnectedPanel';
import { CloudConnectPrompt } from './CloudConnectPrompt';

type Props = {
  /** Null when the cloud is not on. */
  status: CloudStatus | null;
  setting: AutoBackupSetting;
  busy: BackupBusyKind | null;
  actions: CloudActions;
};

const HIT_SLOP = { top: 14, bottom: 14, left: 8, right: 8 };

/** GOOGLE DRIVE (Android) or ICLOUD DRIVE (iPhone): connect, then upload, restore and disconnect. */
export function CloudBackupCard({ status, setting, busy, actions }: Props) {
  const [isHowOpen, setIsHowOpen] = useState(false);
  const isBusy = busy !== null;
  return (
    <>
      <Eyebrow
        label={CLOUD_NAME.toUpperCase()}
        trailing={
          status ? (
            <View style={styles.trailing}>
              <Pressable
                hitSlop={HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="How uploading works"
                accessibilityState={{ expanded: isHowOpen }}
                onPress={() => setIsHowOpen((isOpen) => !isOpen)}
              >
                <Icon name="faq" size={20} color={isHowOpen ? color.primary : color.inkMuted} />
              </Pressable>
              <Pressable
                android_ripple={RIPPLE}
                style={({ pressed }) => [PRESS_CLIP, IOS && pressed && IOS_DIM]}
                accessibilityRole="button"
                accessibilityLabel={IS_IPHONE ? 'Turn off iCloud Drive backup' : 'Disconnect Google Drive'}
                accessibilityState={{ disabled: isBusy }}
                hitSlop={HIT_SLOP}
                disabled={isBusy}
                onPress={actions.disconnect}
              >
                <Text style={styles.toggleLabel}>{IS_IPHONE ? 'Turn off' : 'Disconnect'}</Text>
              </Pressable>
            </View>
          ) : undefined
        }
      />
      <Card style={styles.card}>
        {status ? (
          <CloudConnectedPanel
            status={status}
            setting={setting}
            isHowOpen={isHowOpen}
            isBusy={isBusy}
            isDriveWorking={busy === 'drive'}
            onUploadNow={actions.uploadNow}
            onRestoreLatest={actions.restoreLatest}
          />
        ) : (
          <CloudConnectPrompt isBusy={busy === 'drive'} isDisabled={isBusy} onConnect={actions.connect} />
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, paddingHorizontal: 16, marginBottom: space.section },
  trailing: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  toggleLabel: { fontFamily: font.eyebrow, fontSize: 12.5, color: color.primary },
});
