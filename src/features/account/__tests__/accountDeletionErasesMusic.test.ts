import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';

/** Ed's rule: deleting an account deletes everything on the phone, the songs copied from it included. A plain sign-out keeps them. */

vi.mock('expo-secure-store', () => ({ getItemAsync: async () => null, setItemAsync: async () => undefined, deleteItemAsync: async () => undefined }));
let database: TestDatabase;
vi.mock('@/db/client', () => ({
  openDatabase: async () => database,
  queueWrite: async <T,>(work: (writer: TestDatabase) => Promise<T>) => work(database),
}));
vi.mock('@/notifications/examReminders', () => ({ cancelAllExamReminders: async () => undefined }));
vi.mock('@/api/auth', () => ({ deleteAccount: async () => undefined, signOut: async () => undefined, fetchMe: async () => undefined }));
const endSession = vi.fn(async (_reason: string) => undefined);
vi.mock('@/api/session', () => ({ endSession: (reason: string) => endSession(reason) }));
vi.mock('@/features/backup/backupIdentity', () => ({ prefetchBackupKey: async () => undefined, forgetBackupIdentity: async () => undefined }));
vi.mock('../socialSignIn', () => ({ endGoogleSession: async () => undefined }));
vi.mock('../profilePhoto', () => ({ deleteAllPhotoFiles: vi.fn(), deletePhotoFile: vi.fn() }));
vi.mock('@/features/study/studyFiles', () => ({ deleteAllStudyFiles: vi.fn() }));
vi.mock('@/features/preferences/preferenceFiles', () => ({ deleteAllPreferenceFiles: vi.fn() }));
vi.mock('@/features/preferences/preferenceActions', () => ({ saveLevelResetPending: async () => undefined }));
vi.mock('@/features/tour/store', () => ({ forgetTourOnPhone: async () => undefined }));
vi.mock('@/features/music/musicFiles', () => ({ deleteAllMusicFiles: vi.fn() }));

const { deleteAllMusicFiles } = await import('@/features/music/musicFiles');
const { finishAccountDeletion } = await import('../actions');

beforeEach(async () => {
  database = await openMigratedMemoryDatabase();
  vi.mocked(deleteAllMusicFiles).mockClear();
});

describe('deleting the account', () => {
  it("erases the phone's music folder with the rest of the local data, then ends the session", async () => {
    await finishAccountDeletion();
    expect(deleteAllMusicFiles).toHaveBeenCalledTimes(1);
    expect(endSession).toHaveBeenCalledWith('account_deleted');
  });
});
