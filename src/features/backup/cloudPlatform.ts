import { Platform } from 'react-native';
import { cloudNameFor } from './backupCopy';
import { isICloudSupported } from './iCloudDrive';

/**
 * Where backups go off the phone: Google Drive on Android, iCloud Drive on
 * iPhone. An iPhone build without the iCloud module shows neither.
 */
export const IS_IPHONE = Platform.OS === 'ios';
export const CLOUD_NAME = cloudNameFor(IS_IPHONE);
export const SHOWS_CLOUD_CARD = !IS_IPHONE || isICloudSupported;
