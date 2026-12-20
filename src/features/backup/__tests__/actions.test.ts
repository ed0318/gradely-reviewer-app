import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getProfile, getSettings, saveProfile } from '@/db/repositories/account';
import { getBackupSetting } from '@/db/repositories/backupSettings';
import { getDriveLink, linkDrive, listUploadedNames } from '@/db/repositories/cloudLink';
import { insertChargingAttempt } from '@/db/repositories/attempts';
import { insertTopic } from '@/db/repositories/topics';
import { readAllLocalTables } from '@/db/repositories/localData';
import { FIXTURE_PROFILE, seedPersonData } from '@/db/testing/backupFixtures';
import { buildAttempt, buildTopic } from '@/db/testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';
import { deriveBackupFileKey } from '../backupEnvelope';
import { BackupCancelled } from '../backupErrors';
import type { BackupIdentity } from '../backupEnvelope';
import type { BackupPayload } from '../backupPayload';
import { listFakeFiles, readFakeFile, resetFakeFileSystem, writeFakeFile } from './fakeFileSystem';

const ANA = FIXTURE_PROFILE.accountId;
const ANA_KEY = new Uint8Array(32).fill(7);
const BACKUPS = 'file:///documents/backups/';
const INCOMING = 'file:///cache/restoring/';
const FIRST_SECOND = Date.UTC(2026, 11, 7, 10, 0, 0);

const state = vi.hoisted(() => ({
  database: null as unknown,
  identity: null as { accountId: string; key: Uint8Array } | null,
  isOnline: true,
  calls: [] as string[],
}));

vi.mock('@/lib/query/queryInvalidation', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/query/queryInvalidation')>();
  return { ...real, invalidateQueries: vi.fn(real.invalidateQueries), invalidateQueriesExcept: vi.fn(real.invalidateQueriesExcept) };
});
vi.mock('expo-file-system', () => import('./fakeFileSystem'));
vi.mock('expo-crypto', () => ({ getRandomBytes: (count: number) => new Uint8Array(randomBytes(count)) }));
vi.mock('expo-sharing', () => ({ isAvailableAsync: async () => true, shareAsync: async () => undefined }));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('@/db/client', () => ({
  openDatabase: async () => state.database,
  queueWrite: async <T,>(work: (database: unknown) => Promise<T>) => work(state.database),
}));
vi.mock('../backupIdentity', () => ({
  readBackupIdentity: async () => state.identity,
  readFreshBackupIdentity: async () => state.identity,
  prefetchBackupKey: async () => undefined,
}));
vi.mock('../reachability', () => ({ isOnline: async () => state.isOnline }));
vi.mock('@/notifications/examReminders', () => ({ cancelAllExamReminders: async () => void state.calls.push('cancel reminders') }));
vi.mock('@/notifications/studyReminder', () => ({ reconcileStudyReminder: async () => void state.calls.push('reconcile study reminder') }));
vi.mock('@/features/exams/actions', () => ({ reconcileExamReminders: async () => void state.calls.push('reschedule reminders') }));
vi.mock('@/features/account/profilePhoto', () => ({
  PHOTO_FOLDER: 'profile',
  deletePhotoFile: (path: string | null) => void state.calls.push(`delete photo ${path}`),
}));
const drive = vi.hoisted(() => ({
  openDrive: vi.fn(),
  ensureFolder: vi.fn(async () => 'folder-1'),
  uploadBackup: vi.fn(async (_drive: unknown, _folder: string, name: string) => `drive-id-of-${name}`),
  listDriveBackups: vi.fn(async () => [] as Array<{ id: string; name: string; createdTime: string }>),
  downloadDriveFile: vi.fn(async () => ''),
}));
vi.mock('../googleDrive', () => {
  class DriveError extends Error {
    constructor(readonly kind: 'offline' | 'not-connected' | 'failed', message: string) {
      super(message);
    }
  }
  return { DriveError, connectGoogleDrive: async () => 'ana@gmail.com', disconnectGoogleDrive: async () => undefined, ...drive };
});
vi.mock('../iCloudDrive', () => {
  class ICloudError extends Error {}
  return { ICloudError, isICloudAvailable: async () => false, listICloud: async () => [], saveToICloud: async () => undefined, copyOutOfICloud: async () => undefined };
});

const secureStore = new Map<string, string>();
vi.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => secureStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void secureStore.set(key, value),
  deleteItemAsync: async (key: string) => void secureStore.delete(key),
}));

const { invalidateQueries, invalidateQueriesExcept } = await import('@/lib/query/queryInvalidation');
const { BACKUPS_SIGNAL_ROOTS } = await import('../backupChangeSignal');
const actions = await import('../actions');
const files = await import('../backupFiles');
const { readBackup } = files;

function signInAs(accountId: string, key: Uint8Array = ANA_KEY): BackupIdentity {
  secureStore.set('reviewer.account', JSON.stringify({ id: accountId, email: 'x@example.com', firstName: 'X', lastName: 'Y' }));
  state.identity = { accountId, key };
  return state.identity;
}

async function newPhone(options: { signedInAs?: string; withData?: boolean } = {}): Promise<TestDatabase> {
  const database = await openMigratedMemoryDatabase();
  state.database = database;
  if (options.withData ?? true) await seedPersonData(database);
  signInAs(options.signedInAs ?? ANA);
  return database;
}

let second = 0;
/** Each backup is made one second later, so every file gets its own name. */
const tick = () => vi.setSystemTime(FIRST_SECOND + (second += 1) * 1000);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(FIRST_SECOND);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  second = 0;
  resetFakeFileSystem();
  secureStore.clear();
  state.calls.length = 0;
  vi.mocked(invalidateQueries).mockClear();
  vi.mocked(invalidateQueriesExcept).mockClear();
  state.isOnline = true;
  state.identity = null;
  drive.openDrive.mockReset().mockResolvedValue({ call: async () => new Response() });
  drive.uploadBackup.mockClear();
  drive.listDriveBackups.mockReset().mockResolvedValue([]);
  drive.downloadDriveFile.mockReset().mockResolvedValue('');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Back up now, with no cloud connected', () => {
  it('writes a sealed file that opens to the data, and lists it as the person’s own (AC4)', async () => {
    const database = await newPhone();
    const percents: number[] = [];
    const result = await actions.backUpNow((fraction) => percents.push(Math.floor(fraction * 100)));

    expect(result).toMatchObject({ where: 'phone', why: 'not-connected' });
    expect(result.file.name).toBe('gradely-reviewer-backup-2026-12-07-18-00-00.reviewer');
    expect(listFakeFiles(BACKUPS)).toEqual([`${BACKUPS}${result.file.name}`]);
    expect(await files.listBackups()).toEqual([expect.objectContaining({ name: result.file.name, isMine: true, createdAt: '2026-12-07T10:00:00.000Z' })]);
    expect(readFakeFile(result.file.uri)).not.toContain('Cell biology');

    const payload = readBackup(result.file.uri, state.identity!);
    expect(payload.tables).toEqual(await readAllLocalTables(database));
    expect(payload.settings).toEqual({ lowPointsAlertOn: 0, lowPointsThresholdUnits: 120 });
    expect(percents[percents.length - 1]).toBe(100);
    expect([...percents].sort((a, b) => a - b)).toEqual(percents);
    expect(percents).toContain(80);
  });

  it('carries the profile photo inside the file, and leaves the account out (D2)', async () => {
    const database = await newPhone();
    writeFakeFile('file:///documents/profile/avatar-1.jpg', 'PHOTO-BYTES-AS-BASE64');
    await saveProfile(database, { ...FIXTURE_PROFILE, photoPath: 'profile/avatar-1.jpg' });
    const { file } = await actions.backUpNow();
    const payload = readBackup(file.uri, state.identity!);
    expect(payload.photo).toEqual({ base64Jpeg: 'PHOTO-BYTES-AS-BASE64' });
    expect(JSON.stringify(payload)).not.toContain('owner@example.com');
  });

  it('writes no file and says why when there is no key and no connection (AC7)', async () => {
    await newPhone();
    state.identity = null;
    await expect(actions.backUpNow()).rejects.toMatchObject({ name: 'BackupError', code: 'no-key', message: 'Connect to the internet once so backups can be locked to your account.' });
    expect(listFakeFiles(BACKUPS)).toEqual([]);
  });

  it('leaves nothing behind when it is cancelled, and the list is as before (AC5)', async () => {
    await newPhone();
    const earlier = await actions.backUpNow();
    tick();
    const controller = new AbortController();
    await expect(actions.backUpNow((fraction) => fraction > 0.3 && controller.abort(), controller.signal)).rejects.toBeInstanceOf(BackupCancelled);
    expect(listFakeFiles(BACKUPS)).toEqual([earlier.file.uri]);

    const cancelledAtTheEnd = new AbortController();
    await expect(actions.backUpNow((fraction) => fraction === 0.8 && cancelledAtTheEnd.abort(), cancelledAtTheEnd.signal)).rejects.toBeInstanceOf(BackupCancelled);
    expect(listFakeFiles(BACKUPS)).toEqual([earlier.file.uri]);
  });

  it('keeps only the newest 3 of the person’s own, and never prunes another account’s file (AC6)', async () => {
    await newPhone();
    const handedOver = files.writeBackupForOwner({ schemaVersion: 3, tables: {} as BackupPayload['tables'], settings: null, photo: null }, {
      fileKey: deriveBackupFileKey(new Uint8Array(32).fill(9), new Uint8Array(16).fill(1), 'account-ben'),
      salt: new Uint8Array(16).fill(1),
      accountId: 'account-ben',
    });
    const written: string[] = [];
    for (let count = 0; count < 4; count += 1) {
      tick();
      written.push((await actions.backUpNow()).file.name);
    }
    const names = (await files.listBackups()).map((file) => file.name).sort();
    expect(names).toEqual([...written.slice(1), handedOver.name].sort());
    expect(names).not.toContain(written[0]);
  });
});

describe('restoring (AC9 to AC18)', () => {
  async function backedUpSource() {
    await newPhone();
    writeFakeFile('file:///documents/profile/avatar-source.jpg', 'SOURCE-PHOTO');
    await saveProfile(state.database as TestDatabase, { ...FIXTURE_PROFILE, photoPath: 'profile/avatar-source.jpg' });
    const { file } = await actions.backUpNow();
    const expected = await readAllLocalTables(state.database as TestDatabase);
    return { file, expected };
  }

  it('replaces what is on the phone with the backup, row for row, and leaves points alone (AC9, AC10)', async () => {
    const { file, expected } = await backedUpSource();
    const target = await newPhone({ withData: false });
    await insertTopic(target, buildTopic({ id: 'topic-later', title: 'Added after the backup' }));
    await target.runAsync('UPDATE settings SET balance_units_cache = 4000');

    const outcome = await actions.restoreBackupFile(file);
    expect(outcome.kind).toBe('restored');
    const restored = await readAllLocalTables(target);
    expect(restored.topics).toEqual(expected.topics);
    expect(restored.topic_questions).toEqual(expected.topic_questions);
    expect(restored.attempt_answers).toEqual(expected.attempt_answers);
    expect(restored.exams).toEqual(expected.exams);
    expect(restored.topics.map((topic) => topic.id)).not.toContain('topic-later');
    expect((await getSettings(target)).balanceUnitsCache).toBe(4000);
  });

  it('brings back topics made under another education level, and leaves the level and the points as they are now (templates spec, AC17)', async () => {
    const asLevel = (educationLevel: string) =>
      secureStore.set('reviewer.account', JSON.stringify({ id: ANA, email: 'x@example.com', firstName: 'X', lastName: 'Y', educationLevel, educationLevelOther: null }));
    const source = await newPhone();
    asLevel('elementary');
    // As the 18 Dec build wrote them: the template values are in the rows of a schema 7 backup.
    await source.runAsync("UPDATE topics SET template_id = 'el-mathematics'");
    await source.runAsync("UPDATE topic_questions SET template_item_id = 'el-math-' || id");
    const expected = await readAllLocalTables(source);
    const { file } = await actions.backUpNow();
    expect(readBackup(file.uri, state.identity!).schemaVersion).toBe(7);

    const target = await newPhone({ withData: false });
    asLevel('high_school');
    await insertTopic(target, buildTopic({ id: 'topic-hs', title: 'Made as High School' }));
    await target.runAsync('UPDATE settings SET balance_units_cache = 4000');
    const accountBefore = secureStore.get('reviewer.account');

    expect((await actions.restoreBackupFile(file)).kind).toBe('restored');
    const restored = await readAllLocalTables(target);
    expect(restored.topics).toEqual(expected.topics);
    expect(restored.topics[0].template_id).toBe('el-mathematics');
    expect(restored.topic_questions).toEqual(expected.topic_questions);
    expect(restored.topic_questions.every((row) => String(row.template_item_id).startsWith('el-math-'))).toBe(true);
    expect(secureStore.get('reviewer.account')).toBe(accountBefore);
    expect((await getSettings(target)).balanceUnitsCache).toBe(4000);
  });

  it('brings back the alert setting and the photo, as a new file, and drops the old one (AC11, D17)', async () => {
    const { file } = await backedUpSource();
    const target = await newPhone({ withData: false });
    writeFakeFile('file:///documents/profile/avatar-current.jpg', 'CURRENT-PHOTO');
    await saveProfile(target, { ...FIXTURE_PROFILE, photoPath: 'profile/avatar-current.jpg' });
    tick();

    const outcome = await actions.restoreBackupFile(file);
    expect(outcome.kind === 'restored' && outcome.profile?.photoPath).toBe(`profile/avatar-${Date.now()}.jpg`);
    expect(readFakeFile(`file:///documents/${(await getProfile(target))?.photoPath}`)).toBe('SOURCE-PHOTO');
    expect(state.calls).toContain('delete photo profile/avatar-current.jpg');
    expect(await getSettings(target)).toMatchObject({ lowPointsAlertOn: false, lowPointsThresholdUnits: 120 });
  });

  it('leaves the current photo alone when the backup has none (AC11)', async () => {
    await newPhone();
    const { file } = await actions.backUpNow();
    const target = await newPhone({ withData: false });
    await saveProfile(target, { ...FIXTURE_PROFILE, photoPath: 'profile/avatar-current.jpg' });
    await actions.restoreBackupFile(file);
    expect((await getProfile(target))?.photoPath).toBe('profile/avatar-current.jpg');
    expect(state.calls.filter((call) => call.startsWith('delete photo'))).toEqual([]);
  });

  it('cancels the old reminders before the write and schedules again after it (AC12, D16)', async () => {
    const { file } = await backedUpSource();
    const target = await newPhone({ withData: false });
    vi.spyOn(target, 'withTransactionAsync').mockImplementationOnce(async (work) => {
      state.calls.push('write');
      await work();
    });
    state.calls.length = 0;

    await actions.restoreBackupFile(file);
    expect(state.calls).toEqual(['cancel reminders', 'write', 'reschedule reminders', 'reconcile study reminder']);
    const ids = await target.getAllAsync<{ notification_id: string | null }>('SELECT notification_id FROM exam_attempts');
    expect(ids.every((attempt) => attempt.notification_id === null)).toBe(true);
  });

  it('is refused while an exam charge is pending, with nothing cancelled or changed (AC13)', async () => {
    const { file } = await backedUpSource();
    const target = await newPhone();
    await insertChargingAttempt(target, buildAttempt({ id: 'attempt-charging', examId: 'exam-2', chargeId: 'charge-charging', attemptNumber: 2, status: 'charging' }));
    const before = await readAllLocalTables(target);
    state.calls.length = 0;

    expect(await actions.restoreBackupFile(file)).toEqual({
      kind: 'refused',
      message: 'An exam charge is still being confirmed. Go online, wait a moment, then restore.',
    });
    expect(await readAllLocalTables(target)).toEqual(before);
    expect(state.calls).toEqual([]);
  });

  it('is refused with no key, before the file is even opened', async () => {
    const { file } = await backedUpSource();
    await newPhone();
    state.identity = null;
    expect(await actions.restoreBackupFile(file)).toEqual({ kind: 'refused', message: 'Connect to the internet once so this backup can be opened with your account.' });
  });

  it('refuses another account’s file, and shows it as not mine (AC14)', async () => {
    const { file } = await backedUpSource();
    await newPhone({ signedInAs: 'account-ben', withData: false });
    expect((await files.listBackups())[0]).toMatchObject({ name: file.name, isMine: false });
    await expect(actions.restoreBackupFile(file)).rejects.toMatchObject({ code: 'wrong-account' });
  });

  it('refuses a backup from a newer app, and one too old to read, changing nothing (AC15)', async () => {
    await newPhone();
    const identity = state.identity!;
    const payload = readBackup((await actions.backUpNow()).file.uri, identity);
    const target = await newPhone();
    const before = await readAllLocalTables(target);
    const refusal = async (schemaVersion: number) => {
      tick();
      const odd = await files.writeBackup({ ...payload, schemaVersion }, identity);
      return actions.restoreBackupFile(odd);
    };

    expect(await refusal(99)).toEqual({ kind: 'refused', message: expect.stringContaining('newer version of Gradely Reviewer. Update the app, then restore.') });
    expect(await refusal(1)).toEqual({ kind: 'refused', message: expect.stringContaining('too old to be read') });
    expect(await readAllLocalTables(target)).toEqual(before);
    // The reminders cancelled before the write are put back even when the write was refused.
    expect(state.calls.filter((call) => call === 'reschedule reminders')).toHaveLength(2);
    expect(state.calls.filter((call) => call === 'reconcile study reminder')).toHaveLength(2);
  });

  it('refuses a damaged or cut-off file, changing nothing (AC16)', async () => {
    const { file } = await backedUpSource();
    const target = await newPhone();
    const before = await readAllLocalTables(target);
    const text = readFakeFile(file.uri)!;

    writeFakeFile(file.uri, text.slice(0, text.length - 50));
    await expect(actions.restoreBackupFile(file)).rejects.toMatchObject({ code: 'incomplete' });
    writeFakeFile(file.uri, text.replace(/"ciphertext":"(.)/, (_all, first: string) => `"ciphertext":"${first === 'A' ? 'B' : 'A'}`));
    await expect(actions.restoreBackupFile(file)).rejects.toMatchObject({ code: 'cannot-open' });
    expect(await readAllLocalTables(target)).toEqual(before);
  });

  it('restores a hand-over backup made on phone A on phone B signed in as the owner (AC17)', async () => {
    const owner = await newPhone();
    const { buildBackupPayload } = await import('../backupBuilder');
    const grant = { fileKey: deriveBackupFileKey(ANA_KEY, new Uint8Array(16).fill(4), ANA), salt: new Uint8Array(16).fill(4), accountId: ANA };
    const handover = files.writeBackupForOwner(await buildBackupPayload(), grant);
    const expected = await readAllLocalTables(owner);

    // Phone B has only the file, carried over (Files, Drive, a message).
    const carried = readFakeFile(handover.uri)!;
    resetFakeFileSystem();
    writeFakeFile(handover.uri, carried);
    const phoneB = await newPhone({ withData: false });
    expect((await actions.restoreBackupFile({ ...handover, isMine: true, createdAt: handover.createdAt })).kind).toBe('restored');
    expect((await readAllLocalTables(phoneB)).topic_questions).toEqual(expected.topic_questions);
  });

  it('needs no connection beyond the key: the key’s own offline and fresh reads are in backupIdentity.test.ts (AC18)', async () => {
    const { file } = await backedUpSource();
    const target = await newPhone({ withData: false });
    state.isOnline = false;
    expect((await actions.restoreBackupFile(file)).kind).toBe('restored');
    expect((await readAllLocalTables(target)).topics).toHaveLength(1);
  });
});

describe('the automatic backup (AC19, AC20)', () => {
  const noon = Date.UTC(2026, 11, 7, 12);

  it('writes one backup and stamps it when one is due, and none again the same day', async () => {
    const database = await newPhone();
    expect(await actions.runAutoBackupIfDue(noon)).toBe(true);
    expect(listFakeFiles(BACKUPS)).toHaveLength(1);
    expect((await getBackupSetting(database)).lastRunAt).toBe(noon);

    tick();
    expect(await actions.runAutoBackupIfDue(noon + 3_600_000)).toBe(false);
    expect(listFakeFiles(BACKUPS)).toHaveLength(1);
    expect(await actions.runAutoBackupIfDue(noon + 7 * 86_400_000)).toBe(true);
    expect(listFakeFiles(BACKUPS)).toHaveLength(2);
  });

  it('does nothing while off, and a change to the schedule saves and is read back', async () => {
    const database = await newPhone();
    expect(await actions.saveAutoBackupSetting({ isEnabled: false })).toBe(true);
    expect(await actions.runAutoBackupIfDue(noon)).toBe(false);
    expect(listFakeFiles(BACKUPS)).toEqual([]);
    await actions.saveAutoBackupSetting({ isEnabled: true, frequency: 'daily' });
    expect(await getBackupSetting(database)).toMatchObject({ isEnabled: true, frequency: 'daily' });
  });

  it('fails silently with no key, and does not count as the period’s backup', async () => {
    const database = await newPhone();
    state.identity = null;
    expect(await actions.runAutoBackupIfDue(noon)).toBe(false);
    expect((await getBackupSetting(database)).lastRunAt).toBeNull();
    expect(listFakeFiles(BACKUPS)).toEqual([]);
  });
});

describe('with Google Drive connected', () => {
  async function connectedPhone() {
    const database = await newPhone();
    await linkDrive(database, 'ana@gmail.com', 1);
    return database;
  }

  it('goes straight to Drive when online, and no copy stays on the phone (AC22)', async () => {
    const database = await connectedPhone();
    const result = await actions.backUpNow();
    expect(result.where).toBe('cloud');
    expect(listFakeFiles(BACKUPS)).toEqual([]);
    expect(drive.uploadBackup).toHaveBeenCalledWith(expect.anything(), 'folder-1', result.file.name, expect.not.stringContaining('Cell biology'));
    expect(await listUploadedNames(database, [result.file.name])).toEqual(new Set([result.file.name]));
    expect((await getDriveLink(database))?.folderId).toBe('folder-1');
  });

  it('stays on the phone when offline, then goes up and leaves the phone on the next launch online (AC23)', async () => {
    await connectedPhone();
    state.isOnline = false;
    const result = await actions.backUpNow();
    expect(result).toMatchObject({ where: 'phone', why: 'offline' });
    expect(listFakeFiles(BACKUPS)).toHaveLength(1);
    expect(drive.uploadBackup).not.toHaveBeenCalled();

    state.isOnline = true;
    await actions.runScheduledBackup(Date.UTC(2026, 11, 7, 12));
    expect(drive.uploadBackup.mock.calls.map((call) => call[2])).toContain(result.file.name);
    expect(listFakeFiles(BACKUPS)).toEqual([]);
  });

  it('keeps the file on the phone and says why when Drive refuses (AC33)', async () => {
    await connectedPhone();
    const { DriveError } = await import('../googleDrive');
    drive.openDrive.mockRejectedValue(new DriveError('not-connected', 'Connect Google Drive again.'));
    const result = await actions.backUpNow();
    expect(result).toMatchObject({ where: 'phone', why: 'failed', message: 'Connect Google Drive again.' });
    expect(listFakeFiles(BACKUPS)).toHaveLength(1);
    expect(drive.uploadBackup).not.toHaveBeenCalled();
  });

  it('never uploads another account’s file to this Drive', async () => {
    await connectedPhone();
    state.isOnline = false;
    await actions.backUpNow();
    tick();
    files.writeBackupForOwner({ schemaVersion: 3, tables: {} as BackupPayload['tables'], settings: null, photo: null }, {
      fileKey: new Uint8Array(32).fill(2),
      salt: new Uint8Array(16).fill(1),
      accountId: 'account-ben',
    });
    state.isOnline = true;
    const result = await actions.syncToCloud();
    expect(result).toEqual({ state: 'done', uploaded: 1 });
    expect(listFakeFiles(BACKUPS)).toHaveLength(1);
    expect(await actions.syncToCloud()).toEqual({ state: 'done', uploaded: 0, nothing: 'no-backups' });
  });

  it('says it is off when nothing is connected', async () => {
    await newPhone();
    expect(await actions.syncToCloud()).toEqual({ state: 'off' });
  });

  it('restores the newest backup in Drive, brought down outside the phone’s backups, and says when there is none (AC24)', async () => {
    await connectedPhone();
    expect(await actions.fetchLatestFromCloud()).toBeNull();

    state.isOnline = false;
    const { file } = await actions.backUpNow();
    const text = readFakeFile(file.uri)!;
    drive.listDriveBackups.mockResolvedValue([
      { id: 'newest', name: file.name, createdTime: '2026-12-07T10:00:00Z' },
      { id: 'older', name: 'older.reviewer', createdTime: '2026-11-01T10:00:00Z' },
    ]);
    drive.downloadDriveFile.mockResolvedValue(text);
    const downloaded = await actions.fetchLatestFromCloud();
    expect(downloaded).toMatchObject({ name: file.name, isMine: true });
    expect(downloaded?.uri.startsWith(INCOMING)).toBe(true);
    expect(drive.downloadDriveFile).toHaveBeenCalledWith(expect.anything(), 'newest');
    expect((await files.listBackups()).map((listed) => listed.uri)).toEqual([file.uri]);

    files.discardIncoming(downloaded?.uri);
    expect(listFakeFiles(INCOMING)).toEqual([]);
  });

  it('disconnects and connects, keeping the link in the database', async () => {
    const database = await newPhone();
    expect(await actions.connectDrive()).toBe('ana@gmail.com');
    expect((await getDriveLink(database))?.email).toBe('ana@gmail.com');
    await actions.disconnectDrive();
    expect(await getDriveLink(database)).toBeNull();
  });
});

describe('what the person is told', () => {
  it('says the error’s own sentence, and a plain one for anything else', async () => {
    const { BackupError } = await import('../backupErrors');
    expect(actions.explainBackupError(new BackupError('gone'))).toBe('That backup file is no longer on this device.');
    expect(actions.explainBackupError(new Error('SQLITE_CONSTRAINT: boom'))).toBe('Something went wrong. Nothing on this device has been changed.');
  });

  it('refuses a file that is not a backup when one is brought in', async () => {
    await newPhone();
    await expect(files.saveDownloadedBackup('x.reviewer', 'hello', { toRestore: true })).rejects.toMatchObject({ code: 'not-a-backup' });
    expect(listFakeFiles(INCOMING)).toEqual([]);
  });

  it('reads an unreadable file in the list without hiding it', async () => {
    await newPhone();
    writeFakeFile(`${BACKUPS}junk.reviewer`, 'not a backup');
    expect(await files.listBackups()).toEqual([expect.objectContaining({ name: 'junk.reviewer', createdAt: null, isMine: false })]);
  });
});

describe('what the backup saves mark stale (spec B4)', () => {
  const everyQuery = () => vi.mocked(invalidateQueries).mock.calls.map((call, index) => ({ call, order: vi.mocked(invalidateQueries).mock.invocationCallOrder[index] })).filter(({ call }) => call.length === 0);

  it('a restore marks every query stale, after the topics, exams and backups announcements', async () => {
    await newPhone();
    const { file } = await actions.backUpNow();
    await newPhone({ withData: false });
    vi.mocked(invalidateQueries).mockClear();
    vi.mocked(invalidateQueriesExcept).mockClear();

    expect((await actions.restoreBackupFile(file)).kind).toBe('restored');
    const all = everyQuery();
    expect(all).toHaveLength(1);
    const announcements = [
      ...vi.mocked(invalidateQueriesExcept).mock.invocationCallOrder,
      ...vi.mocked(invalidateQueries).mock.calls.flatMap((call, index) => (call.length > 0 ? [vi.mocked(invalidateQueries).mock.invocationCallOrder[index]] : [])),
    ];
    expect(announcements).toHaveLength(3);
    expect(all[0].order).toBeGreaterThan(Math.max(...announcements));
  });

  it('a refused restore marks nothing stale', async () => {
    await newPhone();
    const { file } = await actions.backUpNow();
    state.identity = null;
    vi.mocked(invalidateQueries).mockClear();
    expect((await actions.restoreBackupFile(file)).kind).toBe('refused');
    expect(invalidateQueries).not.toHaveBeenCalled();
    expect(invalidateQueriesExcept).not.toHaveBeenCalled();
  });

  it('Back up now marks the backup roots stale: the cloud card, the file list and the last-run time (G4)', async () => {
    await newPhone();
    await actions.backUpNow();
    expect(invalidateQueries).toHaveBeenCalledWith(...BACKUPS_SIGNAL_ROOTS);
    expect(BACKUPS_SIGNAL_ROOTS).toEqual(['backup', ['settings', 'backup']]);
  });

  it('saving the automatic backup setting marks nothing stale: the screen already shows it', async () => {
    await newPhone();
    expect(await actions.saveAutoBackupSetting({ isEnabled: false })).toBe(true);
    expect(invalidateQueries).not.toHaveBeenCalled();
    expect(invalidateQueriesExcept).not.toHaveBeenCalled();
  });

  it('the automatic backup stamp marks the setting stale, so its last-run time moves (G4)', async () => {
    await newPhone();
    vi.mocked(invalidateQueries).mockClear();
    expect(await actions.runAutoBackupIfDue(Date.UTC(2026, 11, 7, 12))).toBe(true);
    expect(invalidateQueries).toHaveBeenLastCalledWith(...BACKUPS_SIGNAL_ROOTS);
  });
});
