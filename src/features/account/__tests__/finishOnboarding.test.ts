import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountUser } from '@/api/auth';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';
import type { AccountProfileChange } from '../actions';

/**
 * Finish setup against a real SQLite phone (AC4, AC5, AC8): the name and city go to the server first, then
 * the photo path, alert setting and first topic are written. When the server refuses, nothing is written.
 */

let database: TestDatabase;
vi.mock('@/db/client', () => ({
  openDatabase: async () => database,
  queueWrite: async <T,>(work: (writer: TestDatabase) => Promise<T>) => work(database),
}));

const deletePhotoFile = vi.fn();
vi.mock('../profilePhoto', () => ({ deletePhotoFile: (path: string | null) => deletePhotoFile(path) }));

let nextId = 0;
vi.mock('@/api/educationLevel', () => ({ requestEducationLevel: vi.fn() }));
vi.mock('@/lib/ids', () => ({ createId: () => `topic-${(nextId += 1)}` }));

const saveAccountProfile = vi.fn<(change: AccountProfileChange) => Promise<AccountUser>>();
vi.mock('../actions', () => ({ saveAccountProfile: (change: AccountProfileChange) => saveAccountProfile(change) }));

const { finishOnboarding } = await import('../onboarding');
const { getProfile, getSettings, saveProfile } = await import('@/db/repositories/account');
const { countTopics, listTopicsPage } = await import('@/db/repositories/topics');
const { OfflineError } = await import('@/api/errors');

const VALENZUELA_CODE = '1381600000';
const USER: AccountUser = {
  id: 'account-ana',
  publicId: 'AnaR7x2',
  email: 'ana@example.com',
  firstName: 'Ana',
  lastName: 'Reyes',
  isEmailVerified: true,
  hasPassword: true,
  hasGoogle: false,
  hasApple: false,
  balanceUnits: 0,
};

const ANSWERS = {
  firstName: 'Ana',
  lastName: 'Reyes',
  photoPath: 'profile/avatar-1.jpg',
  placeCode: VALENZUELA_CODE,
  educationLevel: 'college' as const,
  educationLevelOther: null,
  isLowPointsAlertOn: false,
  lowPointsThresholdPoints: 15,
  firstTopic: { title: '  Anatomy  ', subjectLabel: '  ' },
};

beforeEach(async () => {
  saveAccountProfile.mockReset();
  deletePhotoFile.mockReset();
  database = await openMigratedMemoryDatabase();
  await saveProfile(database, { accountId: 'account-ana', email: 'ana@example.com', firstName: '', lastName: '', photoPath: null, placeCode: null });
});

describe('finishing setup', () => {
  it('sends the name with the picked city, then keeps the photo, alert and first topic on the phone', async () => {
    saveAccountProfile.mockResolvedValue(USER);
    const user = await finishOnboarding(ANSWERS, 1_700_000_000_000);

    expect(user).toBe(USER);
    expect(saveAccountProfile).toHaveBeenCalledWith({ firstName: 'Ana', lastName: 'Reyes', placeCode: VALENZUELA_CODE });
    expect((await getProfile(database))?.photoPath).toBe('profile/avatar-1.jpg');
    expect(await getSettings(database)).toMatchObject({ lowPointsAlertOn: false, lowPointsThresholdUnits: 60 });
    const [topic] = await listTopicsPage(database, { limit: 10, offset: 0 });
    expect(topic).toMatchObject({ title: 'Anatomy' });
    expect(await countTopics(database)).toBe(1);
  });

  it('makes no topic when the topic step was skipped', async () => {
    saveAccountProfile.mockResolvedValue(USER);
    await finishOnboarding({ ...ANSWERS, firstTopic: null });
    expect(await countTopics(database)).toBe(0);
  });

  it('writes nothing on the phone when the server cannot be reached, so a retry starts clean', async () => {
    saveAccountProfile.mockRejectedValue(new OfflineError());
    await expect(finishOnboarding(ANSWERS)).rejects.toBeInstanceOf(OfflineError);

    expect((await getProfile(database))?.photoPath).toBeNull();
    expect(await getSettings(database)).toMatchObject({ lowPointsAlertOn: true });
    expect(await countTopics(database)).toBe(0);
    expect(deletePhotoFile).not.toHaveBeenCalled();
  });

  it('replaces a picture the phone already had and deletes the old file only after the new path is saved', async () => {
    saveAccountProfile.mockResolvedValue(USER);
    const { saveProfilePhotoPath } = await import('@/db/repositories/account');
    await saveProfilePhotoPath(database, 'profile/old.jpg');
    const pathWhenDeleted: Array<string | null> = [];
    deletePhotoFile.mockImplementation(() => {
      const row = database.raw.prepare('SELECT photo_path FROM profile WHERE id = 1').get() as { photo_path: string | null };
      pathWhenDeleted.push(row.photo_path);
    });

    await finishOnboarding({ ...ANSWERS, previousPhotoPath: 'profile/old.jpg' });
    expect(deletePhotoFile).toHaveBeenCalledWith('profile/old.jpg');
    expect(pathWhenDeleted).toEqual(['profile/avatar-1.jpg']);
  });

  it('leaves the saved picture alone when setup kept it (an account sent back through setup)', async () => {
    saveAccountProfile.mockResolvedValue(USER);
    const { saveProfilePhotoPath } = await import('@/db/repositories/account');
    await saveProfilePhotoPath(database, 'profile/old.jpg');

    await finishOnboarding({ ...ANSWERS, photoPath: 'profile/old.jpg', previousPhotoPath: 'profile/old.jpg' });
    expect((await getProfile(database))?.photoPath).toBe('profile/old.jpg');
    expect(deletePhotoFile).not.toHaveBeenCalled();
  });
});
