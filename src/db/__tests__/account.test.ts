import { describe, expect, it } from 'vitest';
import {
  deleteProfile,
  getProfile,
  getSettings,
  saveAdExplainerAccepted,
  saveBalanceCache,
  saveLowPointsAlerted,
  saveLowPointsAlertSettings,
  saveProfile,
  saveProfilePlace,
  saveSendableCache,
} from '../repositories/account';
import { openMigratedMemoryDatabase } from '../testing/memoryDatabase';

const PROFILE = { accountId: 'account-1', email: 'student@example.com', firstName: 'Ana', lastName: 'Cruz', photoPath: null, placeCode: null };

describe('profile', () => {
  it('keeps one profile, replaced on save and cleared on sign-out', async () => {
    const database = await openMigratedMemoryDatabase();
    expect(await getProfile(database)).toBeNull();

    await saveProfile(database, PROFILE);
    await saveProfile(database, { ...PROFILE, photoPath: 'file:///profile.jpg' });
    expect(await getProfile(database)).toEqual({ ...PROFILE, photoPath: 'file:///profile.jpg' });

    await deleteProfile(database);
    expect(await getProfile(database)).toBeNull();
  });

  it('keeps the city code with the profile', async () => {
    const database = await openMigratedMemoryDatabase();
    await saveProfile(database, { ...PROFILE, placeCode: '1381600000' });
    expect(await getProfile(database)).toEqual({ ...PROFILE, placeCode: '1381600000' });
  });
});

describe('the profile city', () => {
  it('changes the city and leaves the rest of the profile alone', async () => {
    const database = await openMigratedMemoryDatabase();
    await saveProfile(database, { ...PROFILE, photoPath: 'file:///profile.jpg' });
    expect((await getProfile(database))?.placeCode).toBeNull();

    await saveProfilePlace(database, '1381600000');
    expect(await getProfile(database)).toEqual({ ...PROFILE, photoPath: 'file:///profile.jpg', placeCode: '1381600000' });

    await saveProfilePlace(database, '0401000000');
    expect((await getProfile(database))?.placeCode).toBe('0401000000');
  });

  it('refuses anything but a 10-digit code, so the city can be changed but never cleared', async () => {
    const database = await openMigratedMemoryDatabase();
    await saveProfile(database, { ...PROFILE, placeCode: '1381600000' });
    for (const code of ['', '138160000', '13816000000', 'Valenzuela', '13816000x0']) {
      await expect(saveProfilePlace(database, code)).rejects.toThrow(RangeError);
    }
    expect((await getProfile(database))?.placeCode).toBe('1381600000');
  });

  it('does nothing when there is no profile yet', async () => {
    const database = await openMigratedMemoryDatabase();
    await saveProfilePlace(database, '1381600000');
    expect(await getProfile(database)).toBeNull();
  });
});

describe('settings', () => {
  it('starts with the low-points alert on at 20 points', async () => {
    const database = await openMigratedMemoryDatabase();
    expect(await getSettings(database)).toEqual({
      lowPointsAlertOn: true,
      lowPointsThresholdUnits: 80,
      lowPointsAlerted: false,
      balanceUnitsCache: null,
      balanceCheckedAt: null,
      sendableUnitsCache: null,
      adExplainerAcceptedAt: null,
    });
  });

  it('re-arms the alert when its threshold changes', async () => {
    const database = await openMigratedMemoryDatabase();
    await saveLowPointsAlerted(database, true);
    await saveLowPointsAlertSettings(database, { lowPointsAlertOn: true, lowPointsThresholdUnits: 80 });
    expect(await getSettings(database)).toMatchObject({ lowPointsThresholdUnits: 80, lowPointsAlerted: false });
  });

  it('caches the balance in whole units only', async () => {
    const database = await openMigratedMemoryDatabase();
    await saveBalanceCache(database, 600, 7_000);
    expect(await getSettings(database)).toMatchObject({ balanceUnitsCache: 600, balanceCheckedAt: 7_000 });
    await expect(saveBalanceCache(database, 7.5, 8_000)).rejects.toThrow(RangeError);
  });

  it('keeps the sendable amount and the ad explainer answer', async () => {
    const database = await openMigratedMemoryDatabase();
    await saveSendableCache(database, 380);
    await saveAdExplainerAccepted(database, 9_000);
    expect(await getSettings(database)).toMatchObject({ sendableUnitsCache: 380, adExplainerAcceptedAt: 9_000 });
    await expect(saveSendableCache(database, -4)).rejects.toThrow(RangeError);
  });
});
