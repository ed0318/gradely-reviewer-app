import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/** A backup in the iCloud Drive folder. */
export type ICloudFile = {
  name: string;
  size: number;
  /** Epoch ms it was last written. */
  modifiedMs: number;
  /** iOS has sent it to iCloud. False while it waits for a connection. */
  uploaded: boolean;
  /** It is on this phone, not only in iCloud. */
  downloaded: boolean;
};

/** The native module in `modules/icloud-backup`. */
type ICloudBackupModule = {
  /** True when the phone is signed in to iCloud with iCloud Drive on, and the container can be reached. */
  isAvailable(container: string): Promise<boolean>;
  /** Copies a file into the folder, replacing one of the same name. iOS uploads it when it can. */
  save(container: string, sourceUri: string, name: string): Promise<void>;
  list(container: string): Promise<ICloudFile[]>;
  remove(container: string, name: string): Promise<void>;
  /** Downloads a file from iCloud if it is not on the phone yet, and copies it to `destUri`. */
  copyOut(container: string, name: string, destUri: string): Promise<void>;
};

/** Null on Android, and in an iOS build made before the module existed. */
const nativeModule = requireOptionalNativeModule<ICloudBackupModule>('ICloudBackup');

/**
 * The app's iCloud container. It has to exist in the Apple Developer account
 * and match `ios.entitlements` in app.json.
 */
export const ICLOUD_CONTAINER = 'iCloud.ph.gradely.reviewer';

export class ICloudError extends Error {
  constructor(
    readonly kind: 'unavailable' | 'failed',
    message: string,
  ) {
    super(message);
    this.name = 'ICloudError';
  }
}

/** True on an iPhone build that has the module. */
export const isICloudSupported = Platform.OS === 'ios' && nativeModule !== null;

function requireModule(): ICloudBackupModule {
  if (!nativeModule) throw new ICloudError('unavailable', 'iCloud Drive backup needs the latest version of Gradely Reviewer.');
  return nativeModule;
}

/** Signed in to iCloud with iCloud Drive on, and the container reachable. */
export async function isICloudAvailable(): Promise<boolean> {
  if (!nativeModule) return false;
  return nativeModule.isAvailable(ICLOUD_CONTAINER).catch(() => false);
}

async function callICloud<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ICloudError) throw error;
    // The native message is for the log; the person gets one in plain words.
    console.warn('[reviewer] iCloud Drive call failed', error);
    throw new ICloudError('failed', 'iCloud Drive did not answer.');
  }
}

export const saveToICloud = (uri: string, name: string) => callICloud(() => requireModule().save(ICLOUD_CONTAINER, uri, name));
export const listICloud = () => callICloud(() => requireModule().list(ICLOUD_CONTAINER));
export const copyOutOfICloud = (name: string, destinationUri: string) => callICloud(() => requireModule().copyOut(ICLOUD_CONTAINER, name, destinationUri));
