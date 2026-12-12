import { beforeEach, describe, expect, it, vi } from 'vitest';
import { linkDrive, markUploaded, setICloudOn } from '@/db/repositories/cloudLink';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';
import type { BackupFile } from '../backupFiles';
import { buildCloudStatus } from '../backupFolderStatus';
import type { ICloudFile } from '../iCloudDrive';

/**
 * The cloud card is worked out from one folder listing the caller passes in (`readCloudStatus(files)` reads the
 * database and iCloud, never the folder), on Android and on iPhone. Real SQLite for the upload records; the folder,
 * the platform and iCloud are faked.
 */

const fake = vi.hoisted(() => ({
  database: null as unknown,
  isIphone: false,
  files: [] as BackupFile[],
  isICloudAvailable: true,
  iCloudFiles: [] as ICloudFile[] | Error,
  listings: 0,
}));
vi.mock('@/db/client', () => ({ openDatabase: async () => fake.database, queueWrite: vi.fn() }));
vi.mock('../backupFiles', () => ({
  listBackups: async () => {
    fake.listings += 1;
    return fake.files;
  },
}));
vi.mock('../cloudPlatform', () => ({
  get IS_IPHONE() {
    return fake.isIphone;
  },
}));
vi.mock('../iCloudDrive', () => ({
  isICloudAvailable: async () => fake.isICloudAvailable,
  listICloud: async () => {
    if (fake.iCloudFiles instanceof Error) throw fake.iCloudFiles;
    return fake.iCloudFiles;
  },
}));

const { readCloudStatus } = await import('../cloudStatus');

let database: TestDatabase;

const file = (name: string, createdAt: string | null, isMine = true): BackupFile => ({ name, uri: `file:///backups/${name}`, size: 10, createdAt, isMine });
const iCloudFile = (name: string, uploaded: boolean): ICloudFile => ({ name, size: 10, modifiedMs: 1, uploaded, downloaded: true });

/** The card for the folder as the fake holds it now. It never lists the folder itself. */
async function readStatus() {
  fake.listings = 0;
  const status = await readCloudStatus(fake.files);
  expect(fake.listings).toBe(0);
  return status;
}

beforeEach(async () => {
  database = await openMigratedMemoryDatabase();
  fake.database = database;
  fake.isIphone = false;
  fake.isICloudAvailable = true;
  fake.iCloudFiles = [];
  fake.files = [
    file('b3.reviewer', '2026-12-03T00:00:00.000Z'),
    file('b2.reviewer', '2026-12-02T00:00:00.000Z'),
    file('b1.reviewer', '2026-12-01T00:00:00.000Z'),
    file('theirs.reviewer', '2026-12-04T00:00:00.000Z', false),
    file('unreadable.reviewer', null),
  ];
});

describe('readCloudStatus over one listing (Android, Google Drive)', () => {
  it('Drive not connected: null', async () => {
    expect(await readStatus()).toBeNull();
  });

  it('connected with nothing sent: every own dated file waits; another account\'s and unreadable ones do not', async () => {
    await linkDrive(database, 'student@example.com', 1_000);
    expect(await readStatus()).toEqual({ email: 'student@example.com', lastUploadAt: null, waiting: 3, isUnavailable: false });
  });

  it('connected with some sent, including a file no longer on the phone', async () => {
    await linkDrive(database, 'student@example.com', 1_000);
    await markUploaded(database, 'b1.reviewer', 'drive-1', 2_000);
    await markUploaded(database, 'deleted.reviewer', 'drive-0', 3_000);
    expect(await readStatus()).toEqual({ email: 'student@example.com', lastUploadAt: 3_000, waiting: 2, isUnavailable: false });
  });

  it('an empty folder', async () => {
    await linkDrive(database, 'student@example.com', 1_000);
    fake.files = [];
    expect(await readStatus()).toEqual({ email: 'student@example.com', lastUploadAt: null, waiting: 0, isUnavailable: false });
  });
});

describe('readCloudStatus over one listing (iPhone, iCloud Drive)', () => {
  beforeEach(() => {
    fake.isIphone = true;
  });

  it('iCloud off in the app: null', async () => {
    expect(await readStatus()).toBeNull();
  });

  it('on, with files copied into iCloud that iOS has not sent yet', async () => {
    await setICloudOn(database, true, 1_000);
    await markUploaded(database, 'b1.reviewer', 'b1.reviewer', 2_000);
    await markUploaded(database, 'b2.reviewer', 'b2.reviewer', 2_500);
    fake.iCloudFiles = [iCloudFile('b1.reviewer', true), iCloudFile('b2.reviewer', false), iCloudFile('stray.reviewer', false)];
    // b3 is not copied yet (1), b2 is copied but iOS has not sent it (1); b1 is sent and the stray file is not this phone's.
    expect(await readStatus()).toEqual({ email: null, lastUploadAt: 2_500, waiting: 2, isUnavailable: false });
  });

  it('on, but iCloud Drive is off on the phone: nothing is counted in iCloud', async () => {
    await setICloudOn(database, true, 1_000);
    await markUploaded(database, 'b2.reviewer', 'b2.reviewer', 2_500);
    fake.isICloudAvailable = false;
    fake.iCloudFiles = [iCloudFile('b2.reviewer', false)];
    expect(await readStatus()).toEqual({ email: null, lastUploadAt: 2_500, waiting: 2, isUnavailable: true });
  });

  it('on, and listing iCloud fails: counted as no iCloud files', async () => {
    await setICloudOn(database, true, 1_000);
    await markUploaded(database, 'b2.reviewer', 'b2.reviewer', 2_500);
    fake.iCloudFiles = new Error('icloud');
    expect(await readStatus()).toEqual({ email: null, lastUploadAt: 2_500, waiting: 2, isUnavailable: false });
  });
});

describe('buildCloudStatus is pure', () => {
  it('reads nothing: no folder listing, no database', async () => {
    fake.listings = 0;
    const status = buildCloudStatus(fake.files, { isOn: true, email: null, uploadedNames: new Set(['b1.reviewer']), lastUploadAt: 5, isUnavailable: false, iCloudFiles: [] });
    expect(status).toEqual({ email: null, lastUploadAt: 5, waiting: 2, isUnavailable: false });
    expect(fake.listings).toBe(0);
  });
});
