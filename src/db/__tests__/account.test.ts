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
  saveSendableCache,
} from '../repositories/account';
import { openMigratedMemoryDatabase } from '../testing/memoryDatabase';

const PROFILE = { accountId: 'account-1', email: 'student@example.com', firstName: 'Ana', lastName: 'Cruz', photoPath: null };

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
