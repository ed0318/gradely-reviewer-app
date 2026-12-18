import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountUser } from '@/api/auth';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';

/**
 * The session steps against a real SQLite database: whose phone this is,
 * when the hand-over opens, and what the erase leaves behind.
 */

const secureStore = new Map<string, string>();
vi.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => secureStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    secureStore.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    secureStore.delete(key);
  },
}));

let database: TestDatabase;
vi.mock('@/db/client', () => ({
  openDatabase: async () => database,
  queueWrite: async <T,>(work: (writer: TestDatabase) => Promise<T>) => work(database),
}));

vi.mock('@/notifications/examReminders', () => ({ cancelAllExamReminders: async () => undefined }));

const fetchMe = vi.fn<() => Promise<AccountUser>>();
vi.mock('@/api/auth', () => ({ fetchMe: () => fetchMe() }));

const deletedPhotoFolders: number[] = [];
vi.mock('../profilePhoto', () => ({ deleteAllPhotoFiles: () => deletedPhotoFolders.push(1) }));

const deletedStudyFolders: number[] = [];
vi.mock('@/features/study/studyFiles', () => ({ deleteAllStudyFiles: () => deletedStudyFolders.push(1) }));

const savedLevelMarks: unknown[] = [];
let isMarkClearWritable = true;
vi.mock('@/features/preferences/preferenceActions', () => ({
  saveLevelResetPending: async (mark: unknown) => {
    if (!isMarkClearWritable) throw new Error('disk full');
    savedLevelMarks.push(mark);
  },
}));

const deletedPreferenceFolders: number[] = [];
vi.mock('@/features/preferences/preferenceFiles', () => ({ deleteAllPreferenceFiles: () => deletedPreferenceFolders.push(1) }));

const deletedMusicFolders: number[] = [];
vi.mock('@/features/music/musicFiles', () => ({ deleteAllMusicFiles: () => deletedMusicFolders.push(1) }));

const forgetTour = vi.fn(async () => undefined);
vi.mock('@/features/tour/store', () => ({ forgetTourOnPhone: () => forgetTour() }));

const buildUser = (id: string, firstName: string, balanceUnits = 600): AccountUser => ({
  id,
  publicId: 'AbCd123',
  email: `${firstName.toLowerCase()}@example.com`,
  firstName,
  lastName: 'Reyes',
  isEmailVerified: true,
  hasPassword: true,
  hasGoogle: false,
  hasApple: false,
  balanceUnits,
});

const VALENZUELA = { code: '1381600000', city: 'Valenzuela City', province: null, region: 'National Capital Region (NCR)' };
const SAN_JOSE = { code: '0401000000', city: 'San Jose', province: 'Batangas', region: 'Region IV-A (CALABARZON)' };

// Ana and Ben are returning accounts: a name and a city, so they skip setup.
const ANA = { ...buildUser('account-ana', 'Ana'), place: VALENZUELA };
const BEN = { ...buildUser('account-ben', 'Ben'), place: SAN_JOSE };

async function addTopic() {
  const { insertTopic } = await import('@/db/repositories/topics');
  const { buildTopic } = await import('@/db/testing/fixtures');
  await insertTopic(database, buildTopic());
}

beforeEach(async () => {
  vi.resetModules();
  secureStore.clear();
  deletedPhotoFolders.length = 0;
  deletedStudyFolders.length = 0;
  deletedPreferenceFolders.length = 0;
  deletedMusicFolders.length = 0;
  fetchMe.mockReset();
  forgetTour.mockClear();
  database = await openMigratedMemoryDatabase();
});

describe('signing in', () => {
  it('makes the first account the owner of an empty phone', async () => {
    const { establishSession } = await import('../session');
    const { getProfile, getSettings } = await import('@/db/repositories/account');

    const state = await establishSession(ANA);
    expect(state.kind).toBe('signed_in');
    expect(await getProfile(database)).toMatchObject({ accountId: 'account-ana', firstName: 'Ana', photoPath: null });
    expect((await getSettings(database)).balanceUnitsCache).toBe(600);
  });

  it('always opens the hand-over for a second account on a phone with topics', async () => {
    const { establishSession } = await import('../session');
    await establishSession(ANA);
    await addTopic();

    const state = await establishSession(BEN);
    expect(state).toMatchObject({
      kind: 'handover',
      account: { id: 'account-ben' },
      owner: { accountId: 'account-ana', firstName: 'Ana', summary: { topicCount: 1, questionCount: 0, examCount: 0 } },
    });
    // Nothing of Ana's was touched.
    const { getProfile } = await import('@/db/repositories/account');
    expect((await getProfile(database))?.accountId).toBe('account-ana');
  });

  it('lets a second account take a phone the owner left empty, without a hand-over', async () => {
    const { establishSession } = await import('../session');
    const { getProfile, saveProfilePhotoPath } = await import('@/db/repositories/account');
    await establishSession(ANA);
    await saveProfilePhotoPath(database, 'profile/ana.jpg');

    expect((await establishSession(BEN)).kind).toBe('signed_in');
    expect(await getProfile(database)).toMatchObject({ accountId: 'account-ben', photoPath: null });
    expect(deletedPhotoFolders).toHaveLength(1);
  });

  it('keeps the owner their photo when they sign back in', async () => {
    const { establishSession } = await import('../session');
    const { getProfile, saveProfilePhotoPath } = await import('@/db/repositories/account');
    await establishSession(ANA);
    await saveProfilePhotoPath(database, 'profile/ana.jpg');
    await addTopic();

    expect((await establishSession(ANA)).kind).toBe('signed_in');
    expect((await getProfile(database))?.photoPath).toBe('profile/ana.jpg');
  });
});

describe('onboarding', () => {
  it('opens setup for an account with no name yet, and only for that', async () => {
    const { establishSession, needsOnboarding } = await import('../session');
    const unnamed = { ...ANA, firstName: '', lastName: '' };
    expect((await establishSession(unnamed)).kind).toBe('onboarding');
    expect(needsOnboarding({ firstName: 'Ana', lastName: ' ' }, VALENZUELA.code)).toBe(true);
    expect(needsOnboarding({ firstName: 'Ana', lastName: 'Reyes' }, VALENZUELA.code)).toBe(false);
  });

  it('opens setup when a name is missing, whatever is known about the city', async () => {
    const { needsOnboarding } = await import('../session');
    expect(needsOnboarding({ firstName: '', lastName: 'Reyes', placeCode: VALENZUELA.code }, VALENZUELA.code)).toBe(true);
    expect(needsOnboarding({ firstName: 'Ana', lastName: ' ' }, VALENZUELA.code)).toBe(true);
  });

  it('blocks on a missing city only when the server has said there is none', async () => {
    const { needsOnboarding } = await import('../session');
    const named = { firstName: 'Ana', lastName: 'Reyes' };
    // The server answered: no city, and the phone has none either.
    expect(needsOnboarding({ ...named, placeCode: null }, null)).toBe(true);
    // Never heard from the server about it (an old saved account, or an older server): let them in.
    expect(needsOnboarding({ ...named }, null)).toBe(false);
    expect(needsOnboarding({ ...named, placeCode: undefined }, null)).toBe(false);
    // A city on the phone or on the account always counts.
    expect(needsOnboarding({ ...named, placeCode: null }, VALENZUELA.code)).toBe(false);
    expect(needsOnboarding({ ...named, placeCode: VALENZUELA.code }, null)).toBe(false);
  });

  it('reopens setup after a restart before it was finished', async () => {
    const { establishSession, restoreSession } = await import('../session');
    const { saveToken } = await import('@/api/tokens');
    await establishSession({ ...ANA, firstName: '', lastName: '' });
    await saveToken('token-ana');
    expect((await restoreSession()).state.kind).toBe('onboarding');
  });

  it('a new email account (no name, no city) sees setup with every field empty', async () => {
    const { establishSession } = await import('../session');
    const state = await establishSession({ ...ANA, firstName: '', lastName: '', place: null });
    expect(state).toMatchObject({ kind: 'onboarding', profile: { firstName: '', lastName: '', placeCode: null } });
  });

  it('a Google or Apple newcomer with a name but no city sees setup, name prefilled', async () => {
    const { establishSession } = await import('../session');
    const state = await establishSession({ ...ANA, place: null });
    expect(state).toMatchObject({ kind: 'onboarding', account: { firstName: 'Ana' }, profile: { firstName: 'Ana', lastName: 'Reyes', placeCode: null } });
  });

  it('a returning account with a name and a city skips setup on a fresh phone, and the phone gets the city', async () => {
    const { establishSession } = await import('../session');
    const { getProfile } = await import('@/db/repositories/account');
    const state = await establishSession(ANA);
    expect(state).toMatchObject({ kind: 'signed_in', profile: { placeCode: VALENZUELA.code } });
    expect((await getProfile(database))?.placeCode).toBe(VALENZUELA.code);
  });

  it('an account with a name but no city (a tester) sees setup when the phone has no city either, and its topics stay', async () => {
    const { establishSession } = await import('../session');
    const { summarizeLocalData } = await import('@/db/repositories/localData');
    await establishSession(ANA);
    await addTopic();
    const state = await establishSession({ ...ANA, place: null });
    expect(state.kind).toBe('signed_in');
    // The phone already holds Ana's city, so a server with none does not send her back through setup (AC11).
    await database.runAsync('UPDATE profile SET place_code = NULL');
    expect((await establishSession({ ...ANA, place: null })).kind).toBe('onboarding');
    expect((await summarizeLocalData(database)).topicCount).toBe(1);
  });

  it("a server that does not send a city (an older one) never clears the phone's and never reopens setup", async () => {
    const { establishSession } = await import('../session');
    const { getProfile } = await import('@/db/repositories/account');
    await establishSession(ANA);
    const { place: _omitted, ...fromOlderServer } = ANA;
    expect((await establishSession(fromOlderServer)).kind).toBe('signed_in');
    expect((await getProfile(database))?.placeCode).toBe(VALENZUELA.code);
  });

  it('lets an account in when the server says nothing about a city and the phone has none (an older server)', async () => {
    const { establishSession } = await import('../session');
    const { place: _omitted, ...fromOlderServer } = ANA;
    expect(await establishSession(fromOlderServer)).toMatchObject({ kind: 'signed_in', profile: { placeCode: null } });
  });

  it("a different account's city is never taken from the previous owner's phone copy", async () => {
    const { establishSession } = await import('../session');
    await establishSession(ANA);
    const state = await establishSession({ ...BEN, place: null });
    expect(state).toMatchObject({ kind: 'onboarding', profile: { accountId: 'account-ben', placeCode: null } });
  });

  it('still sends a second, unnamed account on a used phone to the hand-over first', async () => {
    const { establishSession } = await import('../session');
    await establishSession(ANA);
    await addTopic();
    expect((await establishSession({ ...BEN, firstName: '', lastName: '' })).kind).toBe('handover');
  });
});

describe('the hand-over and setup', () => {
  it('after the erase, an account with a name and a city goes straight in; one without a city sees setup', async () => {
    const { completeHandover, establishSession } = await import('../session');
    await establishSession(ANA);
    await addTopic();
    const withCity = await establishSession(BEN);
    if (withCity.kind !== 'handover') throw new Error('expected the hand-over');
    expect(await completeHandover(withCity.account)).toMatchObject({ kind: 'signed_in', profile: { accountId: 'account-ben', placeCode: SAN_JOSE.code } });

    await addTopic();
    const withoutCity = await establishSession({ ...ANA, place: null });
    if (withoutCity.kind !== 'handover') throw new Error('expected the hand-over');
    expect(await completeHandover(withoutCity.account)).toMatchObject({ kind: 'onboarding', profile: { accountId: 'account-ana', placeCode: null } });
  });
});

describe('the hand-over erase', () => {
  it("erases the owner's data and gives the phone to the signed-in account", async () => {
    const { completeHandover, establishSession } = await import('../session');
    const { summarizeLocalData } = await import('@/db/repositories/localData');
    await establishSession(ANA);
    await addTopic();
    const handover = await establishSession(BEN);
    if (handover.kind !== 'handover') throw new Error('expected the hand-over');

    const state = await completeHandover(handover.account);
    expect(state).toMatchObject({ kind: 'signed_in', profile: { accountId: 'account-ben' } });
    expect(await summarizeLocalData(database)).toEqual({ topicCount: 0, questionCount: 0, examCount: 0 });
    expect(deletedStudyFolders).toHaveLength(1);
    expect(deletedPreferenceFolders).toHaveLength(1);
    // The songs copied from the phone go with them.
    expect(deletedMusicFolders).toHaveLength(1);
    // The new owner gets the tour from the start.
    expect(forgetTour).toHaveBeenCalledTimes(1);
  });

  it('keeps the tour for the same person signing out and back in', async () => {
    const { establishSession } = await import('../session');
    await establishSession(ANA);
    await addTopic();
    await establishSession(ANA);
    expect(forgetTour).not.toHaveBeenCalled();
    // A plain sign-out keeps the preferences too.
    expect(deletedPreferenceFolders).toHaveLength(0);
    expect(deletedMusicFolders).toHaveLength(0);
  });
});

describe('syncing the account from the server', () => {
  it("takes the server's city, keeps the saved picture, and updates the saved account", async () => {
    const { establishSession, syncAccountFromServer } = await import('../session');
    const { readAccountSnapshot } = await import('../accountSnapshot');
    const { getProfile, saveProfilePhotoPath } = await import('@/db/repositories/account');
    const state = await establishSession(ANA);
    if (state.kind !== 'signed_in') throw new Error('expected a signed-in phone');
    await saveProfilePhotoPath(database, 'profile/ana.jpg');

    // The screen's copy of the profile is older than the saved one: the picture must not be lost.
    const synced = await syncAccountFromServer({ ...ANA, place: SAN_JOSE }, state.profile);
    expect(synced).toMatchObject({ placeCode: SAN_JOSE.code, photoPath: 'profile/ana.jpg' });
    expect(await getProfile(database)).toEqual(synced);
    expect(await readAccountSnapshot()).toMatchObject({ placeCode: SAN_JOSE.code });
  });

  it('keeps the phone city when the server sends none, or sends null', async () => {
    const { establishSession, syncAccountFromServer } = await import('../session');
    const state = await establishSession(ANA);
    if (state.kind !== 'signed_in') throw new Error('expected a signed-in phone');
    const { place: _omitted, ...fromOlderServer } = ANA;

    expect((await syncAccountFromServer(fromOlderServer, state.profile)).placeCode).toBe(VALENZUELA.code);
    expect((await syncAccountFromServer({ ...ANA, place: null }, state.profile)).placeCode).toBe(VALENZUELA.code);
  });
});

describe('launching', () => {
  it('is signed out with no token, even with a profile on the phone', async () => {
    const { establishSession, restoreSession } = await import('../session');
    await establishSession(ANA);
    expect((await restoreSession()).state).toEqual({ kind: 'signed_out' });
  });

  it('restores offline from the token and the saved account, without asking /me', async () => {
    const { establishSession, restoreSession } = await import('../session');
    const { saveToken } = await import('@/api/tokens');
    await establishSession(ANA);
    await saveToken('token-ana');

    const restored = await restoreSession();
    expect(restored.state).toMatchObject({ kind: 'signed_in', account: { id: 'account-ana' } });
    expect(restored.user).toBeNull();
    expect(fetchMe).not.toHaveBeenCalled();
  });

  it('reads the kept clock before it decides anything, so a clock set back cannot take time behind it', async () => {
    const SERVER = Date.UTC(2026, 11, 13, 12, 0, 0);
    secureStore.set('reviewer.clock', JSON.stringify({ floor: SERVER, skew: 0, phoneAt: SERVER }));
    const { restoreSession } = await import('../session');
    const { serverNow } = await import('@/lib/serverClock');
    vi.useFakeTimers({ toFake: ['Date'], now: SERVER - 9 * 24 * 60 * 60 * 1000 });
    await restoreSession();
    expect(serverNow()).toBeGreaterThanOrEqual(SERVER);
    vi.useRealTimers();
  });

  it('decides setup offline from the saved account and the phone city: a city skips it, none opens it', async () => {
    const { establishSession, restoreSession } = await import('../session');
    const { saveToken } = await import('@/api/tokens');
    await establishSession(ANA);
    await saveToken('token-ana');
    expect((await restoreSession()).state).toMatchObject({ kind: 'signed_in', profile: { placeCode: VALENZUELA.code } });

    // The server said there is none, and the phone has none: setup, offline too.
    await database.runAsync('UPDATE profile SET place_code = NULL');
    secureStore.set('reviewer.account', JSON.stringify({ id: 'account-ana', email: 'ana@example.com', firstName: 'Ana', lastName: 'Reyes', placeCode: null }));
    expect((await restoreSession()).state.kind).toBe('onboarding');

    // A saved account from before cities existed has no city field at all: the server never said, so offline lets them in.
    secureStore.set('reviewer.account', JSON.stringify({ id: 'account-ana', email: 'ana@example.com', firstName: 'Ana', lastName: 'Reyes' }));
    expect((await restoreSession()).state.kind).toBe('signed_in');

    // And a city on the phone always counts.
    secureStore.set('reviewer.account', JSON.stringify({ id: 'account-ana', email: 'ana@example.com', firstName: 'Ana', lastName: 'Reyes', placeCode: null }));
    await database.runAsync("UPDATE profile SET place_code = '0401000000'");
    expect((await restoreSession()).state.kind).toBe('signed_in');
    expect(fetchMe).not.toHaveBeenCalled();
  });

  it('sends an account let in offline to setup once the server says it has no city', async () => {
    const { establishSession, syncAccountFromServer, needsOnboarding, toAccountSnapshot } = await import('../session');
    const { readAccountSnapshot } = await import('../accountSnapshot');
    const { place: _omitted, ...fromOlderServer } = ANA;
    const state = await establishSession(fromOlderServer);
    if (state.kind !== 'signed_in') throw new Error('expected a signed-in phone');
    expect(await readAccountSnapshot()).not.toHaveProperty('placeCode', null);

    const checked = await syncAccountFromServer({ ...ANA, place: null }, state.profile);
    expect(needsOnboarding(toAccountSnapshot({ ...ANA, place: null }), checked.placeCode)).toBe(true);
    expect(await readAccountSnapshot()).toMatchObject({ placeCode: null });
  });

  it('reopens the hand-over after a restart in the middle of one', async () => {
    const { establishSession, restoreSession } = await import('../session');
    const { saveToken } = await import('@/api/tokens');
    await establishSession(ANA);
    await addTopic();
    await establishSession(BEN);
    await saveToken('token-ben');

    expect((await restoreSession()).state.kind).toBe('handover');
  });

  it('asks /me when there is a token but no saved account, and signs out if it cannot', async () => {
    const { restoreSession } = await import('../session');
    const { saveToken } = await import('@/api/tokens');
    await saveToken('token-ana');
    fetchMe.mockResolvedValueOnce(ANA);
    const restored = await restoreSession();
    expect(restored.state.kind).toBe('signed_in');
    // AC17: the one /me it asked is handed back, so the launch applies it and asks nothing more.
    expect(restored.user).toBe(ANA);
    expect(fetchMe).toHaveBeenCalledTimes(1);

    secureStore.delete('reviewer.account');
    fetchMe.mockRejectedValueOnce(new Error('offline'));
    expect((await restoreSession()).state).toEqual({ kind: 'signed_out' });
  });
});

describe('signing out with a level change in flight', () => {
  it('clears the mark, and a disk that refuses only logs a warning', async () => {
    const { clearLevelResetMarkOnSignOut } = await import('../session');
    await clearLevelResetMarkOnSignOut();
    expect(savedLevelMarks).toEqual([null]);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    isMarkClearWritable = false;
    await expect(clearLevelResetMarkOnSignOut()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
    isMarkClearWritable = true;
    warn.mockRestore();
  });
});
