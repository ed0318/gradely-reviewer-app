import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountUser } from '@/api/auth';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';

/** Finish setup and the picture: an account sent back through setup keeps its picture unless it is replaced or removed. */

let database: TestDatabase;
vi.mock('@/db/client', () => ({
  openDatabase: async () => database,
  queueWrite: async <T,>(work: (writer: TestDatabase) => Promise<T>) => work(database),
}));

vi.mock('@/api/educationLevel', () => ({ requestEducationLevel: vi.fn() }));
vi.mock('@/lib/ids', () => ({ createId: () => 'id-1' }));

const USER = { id: 'account-ana', email: 'ana@example.com', firstName: 'Ana', lastName: 'Reyes' } as AccountUser;
vi.mock('../actions', () => ({ saveAccountProfile: vi.fn(async () => USER) }));
const deletePhotoFile = vi.fn();
vi.mock('../profilePhoto', () => ({ deletePhotoFile: (path: string | null) => deletePhotoFile(path) }));

const ANSWERS = { firstName: 'Ana', lastName: 'Reyes', placeCode: '1381600000', educationLevel: 'college' as const, educationLevelOther: null, isLowPointsAlertOn: true, lowPointsThresholdPoints: 20, firstTopic: null };

beforeEach(async () => {
  deletePhotoFile.mockClear();
  database = await openMigratedMemoryDatabase();
  const { saveProfile } = await import('@/db/repositories/account');
  await saveProfile(database, { accountId: 'account-ana', email: 'ana@example.com', firstName: 'Ana', lastName: 'Reyes', photoPath: 'profile/old.jpg', placeCode: null });
});

const storedPhoto = async () => (await (await import('@/db/repositories/account')).getProfile(database))?.photoPath;

describe('finishing setup with a picture already on the phone', () => {
  it('keeps it, and deletes nothing, when it is not changed', async () => {
    const { finishOnboarding } = await import('../onboarding');
    await finishOnboarding({ ...ANSWERS, photoPath: 'profile/old.jpg', previousPhotoPath: 'profile/old.jpg' });
    expect(await storedPhoto()).toBe('profile/old.jpg');
    expect(deletePhotoFile).not.toHaveBeenCalled();
  });

  it('replaces it with the new one and deletes the old file', async () => {
    const { finishOnboarding } = await import('../onboarding');
    await finishOnboarding({ ...ANSWERS, photoPath: 'profile/new.jpg', previousPhotoPath: 'profile/old.jpg' });
    expect(await storedPhoto()).toBe('profile/new.jpg');
    expect(deletePhotoFile).toHaveBeenCalledWith('profile/old.jpg');
  });

  it('removes it when the person removed it, and deletes the file', async () => {
    const { finishOnboarding } = await import('../onboarding');
    await finishOnboarding({ ...ANSWERS, photoPath: null, previousPhotoPath: 'profile/old.jpg' });
    expect(await storedPhoto()).toBeNull();
    expect(deletePhotoFile).toHaveBeenCalledWith('profile/old.jpg');
  });

  it('saves a first picture on a phone with none, as before', async () => {
    await database.runAsync('UPDATE profile SET photo_path = NULL');
    const { finishOnboarding } = await import('../onboarding');
    await finishOnboarding({ ...ANSWERS, photoPath: 'profile/first.jpg' });
    expect(await storedPhoto()).toBe('profile/first.jpg');
    expect(deletePhotoFile).not.toHaveBeenCalled();
  });
});
