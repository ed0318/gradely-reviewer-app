import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountUser } from '@/api/auth';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';

/** Saving the name and city: what is sent, and what the phone keeps once the server has answered. */

let database: TestDatabase;
vi.mock('@/db/client', () => ({
  openDatabase: async () => database,
  queueWrite: async <T,>(work: (writer: TestDatabase) => Promise<T>) => work(database),
}));

const updateAccountProfile = vi.fn<(update: unknown) => Promise<AccountUser>>();
vi.mock('@/api/auth', () => ({ updateAccountProfile: (update: unknown) => updateAccountProfile(update) }));
vi.mock('@/api/session', () => ({ endSession: async () => undefined }));
vi.mock('@/features/backup/backupIdentity', () => ({ prefetchBackupKey: async () => undefined }));
vi.mock('../session', () => ({ eraseLocalDataAndPhotos: async () => undefined, establishSession: async () => undefined }));
vi.mock('../socialSignIn', () => ({}));
vi.mock('../profilePhoto', () => ({}));
vi.mock('@/db/repositories/cloudLink', () => ({ unlinkDrive: async () => undefined }));

const VALENZUELA = { code: '1381600000', city: 'Valenzuela City', province: null, region: 'National Capital Region (NCR)' };
const ACCOUNT: AccountUser = {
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

beforeEach(async () => {
  updateAccountProfile.mockReset();
  database = await openMigratedMemoryDatabase();
  const { saveProfile } = await import('@/db/repositories/account');
  await saveProfile(database, { accountId: 'account-ana', email: 'ana@example.com', firstName: '', lastName: '', photoPath: null, placeCode: null });
});

describe('saving the name and city', () => {
  it('sends the trimmed name with the whole place, and keeps what the server returned', async () => {
    updateAccountProfile.mockResolvedValue({ ...ACCOUNT, place: VALENZUELA });
    const { saveAccountProfile } = await import('../actions');
    const { getProfile } = await import('@/db/repositories/account');

    await saveAccountProfile({ firstName: ' Ana ', lastName: 'Reyes ', placeCode: VALENZUELA.code });

    expect(updateAccountProfile).toHaveBeenCalledWith({ firstName: 'Ana', lastName: 'Reyes', place: VALENZUELA });
    expect(await getProfile(database)).toMatchObject({ firstName: 'Ana', lastName: 'Reyes', placeCode: VALENZUELA.code });
  });

  it('keeps the city on the phone when an older server does not send it back', async () => {
    updateAccountProfile.mockResolvedValue(ACCOUNT);
    const { saveAccountProfile } = await import('../actions');
    const { getProfile } = await import('@/db/repositories/account');

    await saveAccountProfile({ firstName: 'Ana', lastName: 'Reyes', placeCode: VALENZUELA.code });
    expect((await getProfile(database))?.placeCode).toBe(VALENZUELA.code);
  });

  it('sends no place when the city did not change, and leaves the phone city alone', async () => {
    const { saveProfilePlace, getProfile } = await import('@/db/repositories/account');
    await saveProfilePlace(database, VALENZUELA.code);
    updateAccountProfile.mockResolvedValue({ ...ACCOUNT, lastName: 'Cruz', place: VALENZUELA });
    const { saveAccountProfile } = await import('../actions');

    await saveAccountProfile({ firstName: 'Ana', lastName: 'Cruz' });

    expect(updateAccountProfile).toHaveBeenCalledWith({ firstName: 'Ana', lastName: 'Cruz', place: undefined });
    expect(await getProfile(database)).toMatchObject({ lastName: 'Cruz', placeCode: VALENZUELA.code });
  });

  it('saves nothing on the phone when the server refuses, and refuses a code that is not on the list', async () => {
    updateAccountProfile.mockRejectedValue(new Error('offline'));
    const { saveAccountProfile } = await import('../actions');
    const { getProfile } = await import('@/db/repositories/account');

    await expect(saveAccountProfile({ firstName: 'Ana', lastName: 'Reyes', placeCode: VALENZUELA.code })).rejects.toThrow('offline');
    expect(await getProfile(database)).toMatchObject({ firstName: '', placeCode: null });

    await expect(saveAccountProfile({ firstName: 'Ana', lastName: 'Reyes', placeCode: '9999999999' })).rejects.toBeInstanceOf(RangeError);
    expect(updateAccountProfile).toHaveBeenCalledTimes(1);
  });
});
