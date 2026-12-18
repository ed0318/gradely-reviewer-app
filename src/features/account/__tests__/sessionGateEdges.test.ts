import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountUser } from '@/api/auth';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';

/**
 * The setup gate's edge cases (spec reviewer-onboarding.md, Flow table and D2): a Google name that is only
 * spaces, a server city that differs from the phone's, a hand-over where the next account's server sends no
 * city, setup finished against an older server, and a relaunch offline after setup or a restore.
 * Same real-SQLite setup as session.test.ts.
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
vi.mock('../profilePhoto', () => ({ deleteAllPhotoFiles: () => undefined }));
vi.mock('@/features/study/studyFiles', () => ({ deleteAllStudyFiles: () => undefined }));
vi.mock('@/features/preferences/preferenceFiles', () => ({ deleteAllPreferenceFiles: () => undefined }));
vi.mock('@/features/music/musicFiles', () => ({ deleteAllMusicFiles: () => undefined }));
const forgetTour = vi.fn(async () => undefined);
vi.mock('@/features/tour/store', () => ({ forgetTourOnPhone: () => forgetTour() }));

const VALENZUELA = { code: '1381600000', city: 'Valenzuela City', province: null, region: 'National Capital Region (NCR)' };
const SAN_JOSE = { code: '0401000000', city: 'San Jose', province: 'Batangas', region: 'Region IV-A (CALABARZON)' };

const buildUser = (id: string, firstName: string, lastName: string, extra: Partial<AccountUser> = {}): AccountUser => ({
  id,
  publicId: 'AbCd123',
  email: `${id}@example.com`,
  firstName,
  lastName,
  isEmailVerified: true,
  hasPassword: true,
  hasGoogle: false,
  hasApple: false,
  balanceUnits: 0,
  ...extra,
});

const ANA = buildUser('account-ana', 'Ana', 'Reyes', { place: VALENZUELA });

async function addTopic() {
  const { insertTopic } = await import('@/db/repositories/topics');
  const { buildTopic } = await import('@/db/testing/fixtures');
  await insertTopic(database, buildTopic({ id: `topic-${Math.random()}` }));
}

beforeEach(async () => {
  vi.resetModules();
  secureStore.clear();
  fetchMe.mockReset();
  forgetTour.mockClear();
  database = await openMigratedMemoryDatabase();
});

describe('who sees setup', () => {
  it('a Google account whose name is only spaces sees setup, even with a city', async () => {
    const { establishSession } = await import('../session');
    const google = buildUser('account-g', '  ', '\t', { hasGoogle: true, hasPassword: false, place: VALENZUELA });
    expect((await establishSession(google)).kind).toBe('onboarding');
  });

  it('a Google account with a given name but no family name sees setup, first name prefilled', async () => {
    const { establishSession } = await import('../session');
    const google = buildUser('account-g', 'Ñiño', '', { hasGoogle: true, hasPassword: false, place: null });
    expect(await establishSession(google)).toMatchObject({ kind: 'onboarding', account: { firstName: 'Ñiño', lastName: '' } });
  });

  it("the server's city wins over a different phone copy for the same person on sign-in", async () => {
    const { establishSession } = await import('../session');
    const { getProfile } = await import('@/db/repositories/account');
    await establishSession(ANA);
    // Changed on another phone.
    const state = await establishSession({ ...ANA, place: SAN_JOSE });
    expect(state).toMatchObject({ kind: 'signed_in', profile: { placeCode: SAN_JOSE.code } });
    expect((await getProfile(database))?.placeCode).toBe(SAN_JOSE.code);
  });

  it('a server that says null keeps the same person out of setup when the phone has a city (D2)', async () => {
    const { establishSession } = await import('../session');
    await establishSession(ANA);
    expect(await establishSession({ ...ANA, place: null })).toMatchObject({ kind: 'signed_in', profile: { placeCode: VALENZUELA.code } });
  });
});

describe('the hand-over and the city', () => {
  it("never gives the next owner the previous owner's city when their server sends none (older server)", async () => {
    const { completeHandover, establishSession } = await import('../session');
    await establishSession(ANA);
    await addTopic();
    const { place: _none, ...benFromOlderServer } = buildUser('account-ben', 'Ben', 'Cruz');
    const handover = await establishSession(benFromOlderServer);
    if (handover.kind !== 'handover') throw new Error('expected the hand-over');

    // The previous owner's city is gone. An older server never said whether Ben has one, so he is let in (offline-first).
    expect(await completeHandover(handover.account)).toMatchObject({ kind: 'signed_in', profile: { accountId: 'account-ben', placeCode: null } });
    expect(forgetTour).toHaveBeenCalledTimes(1);
  });

  it('after the erase, a new email account with no name sees setup with every field empty', async () => {
    const { completeHandover, establishSession } = await import('../session');
    await establishSession(ANA);
    await addTopic();
    const handover = await establishSession(buildUser('account-new', '', '', { place: null }));
    if (handover.kind !== 'handover') throw new Error('expected the hand-over');

    expect(await completeHandover(handover.account)).toMatchObject({
      kind: 'onboarding',
      profile: { accountId: 'account-new', firstName: '', lastName: '', placeCode: null, photoPath: null },
    });
  });

  it('a new owner of an empty phone (no hand-over screen) also starts with no city and a forgotten tour', async () => {
    const { establishSession } = await import('../session');
    await establishSession(ANA);
    expect(await establishSession(buildUser('account-ben', 'Ben', 'Cruz', { place: null }))).toMatchObject({ kind: 'onboarding', profile: { placeCode: null } });
    expect(forgetTour).toHaveBeenCalledTimes(1);
  });
});

describe('after setup, on the next launch offline (AC4, AC9, AC11)', () => {
  it('does not reopen setup once the server has the city', async () => {
    const { establishSession, restoreSession, syncAccountFromServer } = await import('../session');
    const { saveToken } = await import('@/api/tokens');
    // `place: null` is the server saying "no city yet" (not an older server), so setup opens.
    const start = await establishSession({ ...ANA, place: null });
    expect(start.kind).toBe('onboarding');
    if (start.kind !== 'onboarding') return;

    await syncAccountFromServer(ANA, start.profile);
    await saveToken('token-ana');
    expect((await restoreSession()).state).toMatchObject({ kind: 'signed_in', profile: { placeCode: VALENZUELA.code } });
    expect(fetchMe).not.toHaveBeenCalled();
  });

  it('does not reopen setup when an older server took the name but echoed no city', async () => {
    const { establishSession, needsOnboarding, restoreSession, syncAccountFromServer } = await import('../session');
    const { saveProfilePlace } = await import('@/db/repositories/account');
    const { readAccountSnapshot } = await import('../accountSnapshot');
    const { saveToken } = await import('@/api/tokens');
    const { place: _none, ...olderServerAna } = ANA;
    // Signed in while the server said "no city", then the PATCH reply came from a server that sends no `place`.
    const start = await establishSession({ ...ANA, place: null });
    expect(start.kind).toBe('onboarding');
    if (start.kind !== 'onboarding') return;

    // What saveAccountProfile does: the city the person picked goes on the phone.
    await saveProfilePlace(database, SAN_JOSE.code);
    const synced = await syncAccountFromServer(olderServerAna, start.profile);
    expect(synced.placeCode).toBe(SAN_JOSE.code);
    expect(needsOnboarding(olderServerAna, synced.placeCode)).toBe(false);
    expect((await readAccountSnapshot())?.placeCode).toBe(SAN_JOSE.code);

    await saveToken('token-ana');
    expect((await restoreSession()).state.kind).toBe('signed_in');
  });

  it('a restore that brought topics leaves the gate and the city alone', async () => {
    const { establishSession, restoreSession } = await import('../session');
    const { saveToken } = await import('@/api/tokens');
    await establishSession(ANA);
    // What a restore adds: topics; the profile row is not part of a backup (D8).
    await addTopic();
    await addTopic();
    await saveToken('token-ana');
    expect((await restoreSession()).state).toMatchObject({ kind: 'signed_in', profile: { accountId: 'account-ana', placeCode: VALENZUELA.code } });
    expect(forgetTour).not.toHaveBeenCalled();
  });
});
