import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import type { AutoBackupSetting } from '@/db/records';
import { color, font, radius } from '@/theme/theme';
import { describeCloudStatus } from '../backupCopy';
import { CLOUD_NAME, IS_IPHONE } from '../cloudPlatform';
import type { CloudStatus } from '../cloudStatus';
import { FileButton } from './FileButton';
import { HowUploadingWorks } from './HowUploadingWorks';

type Props = {
  status: CloudStatus;
  setting: AutoBackupSetting;
  isHowOpen: boolean;
  isBusy: boolean;
  isDriveWorking: boolean;
  onUploadNow: () => void;
  onRestoreLatest: () => void;
};

/** The cloud card once it is on: the account, what is waiting, Upload now and Restore from it. */
export function CloudConnectedPanel({ status, setting, isHowOpen, isBusy, isDriveWorking, onUploadNow, onRestoreLatest }: Props) {
  const { state, lastUpload } = describeCloudStatus(status, IS_IPHONE);
  return (
    <>
      <View style={styles.row}>
        <View style={styles.icon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Icon name="backup" size={18} color={color.primary} />
        </View>
        <View style={styles.text}>
          <Text style={styles.email} numberOfLines={1}>
            {status.email ?? CLOUD_NAME}
          </Text>
          <Text style={[styles.meta, status.isUnavailable && { color: color.rust }]}>{state}</Text>
          <Text style={styles.meta}>{lastUpload}</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <FileButton label="Upload now" isDisabled={isBusy} onPress={onUploadNow} />
        <FileButton label={IS_IPHONE ? 'Restore from iCloud' : 'Restore from Drive'} isDisabled={isBusy} onPress={onRestoreLatest} />
        {isDriveWorking && <ActivityIndicator size="small" color={color.primary} />}
      </View>
      {isHowOpen && <HowUploadingWorks setting={setting} />}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 36, height: 36, borderRadius: radius.field, backgroundColor: color.primaryTint, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
  email: { fontFamily: font.rowTitle, fontSize: 14, color: color.ink },
  meta: { fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12, alignItems: 'center' },
});
