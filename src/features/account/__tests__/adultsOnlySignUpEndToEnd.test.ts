import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';

/**
 * reviewer-adults-only AC1, AC4, AC5, AC7: the sign-in form over the real actions, session, request code and a real SQLite
 * database, on a phone that an earlier build marked as refused for being under 11. Only the provider sheets, the keystore
 * and the wire are stand-ins. The wire refuses any key the API contract does not name, so an age field cannot slip in.
 */

const OLD_REFUSAL_KEY = 'reviewer.underAgeRefusal';
const world = vi.hoisted(() => ({ keystore: new Map<string, string>(), keystoreReads: [] as string[], database: null as unknown, platform: 'android' as 'android' | 'ios' }));

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', async () => {
  const stub = await import('@/testing/reactNativeStub');
  return { ...stub, Platform: { ...stub.Platform, get OS() { return world.platform; } } };
});
const readKept = (key: string) => {
  world.keystoreReads.push(key);
  return world.keystore.get(key) ?? null;
};
vi.mock('expo-secure-store', () => ({
  getItem: (key: string) => readKept(key),
  getItemAsync: async (key: string) => readKept(key),
  setItemAsync: async (key: string, value: string) => void world.keystore.set(key, value),
  deleteItemAsync: async (key: string) => void world.keystore.delete(key),
}));
vi.mock('expo-crypto', () => ({ getRandomBytes: (count: number) => new Uint8Array(count), randomUUID: () => 'uuid' }));
vi.mock('expo-web-browser', () => ({ openAuthSessionAsync: vi.fn() }));
vi.mock('expo-apple-authentication', () => ({
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
  isAvailableAsync: async () => true,
  signInAsync: async () => ({ identityToken: 'apple-token', authorizationCode: 'apple-code', fullName: { givenName: 'Niña', familyName: 'Peñaflor' } }),
}));
vi.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { configure: () => undefined, hasPlayServices: async () => true, signIn: async () => ({ type: 'success', data: { idToken: 'google-token' } }), signOut: async () => null },
  isCancelledResponse: () => false,
  isSuccessResponse: () => true,
  isErrorWithCode: () => false,
  statusCodes: {},
}));
vi.mock('@/db/client', () => ({
  openDatabase: async () => world.database,
  queueWrite: async <T,>(work: (database: unknown) => Promise<T>) => work(world.database),
}));
vi.mock('@/notifications/examReminders', () => ({ cancelAllExamReminders: async () => undefined }));
vi.mock('@/features/backup/backupIdentity', () => ({ prefetchBackupKey: async () => undefined, forgetBackupIdentity: async () => undefined }));
vi.mock('../profilePhoto', () => ({ deleteAllPhotoFiles: () => undefined, deletePhotoFile: () => undefined, pickProfilePhoto: async () => null }));
vi.mock('@/features/study/studyFiles', () => ({ deleteAllStudyFiles: () => undefined }));
vi.mock('@/features/preferences/preferenceFiles', () => ({ deleteAllPreferenceFiles: () => undefined }));
vi.mock('@/features/music/musicFiles', () => ({ deleteAllMusicFiles: () => undefined }));
vi.mock('@/features/tour/store', () => ({ forgetTourOnPhone: async () => undefined }));
const applySession = vi.fn();
vi.mock('@/state/AccountProvider', () => ({ useAccount: () => ({ applySession }) }));
vi.hoisted(() => {
  process.env.EXPO_PUBLIC_API_URL = 'http://api.test/v1';
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID = 'web-client-id';
  process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = 'ios-client-id';
});

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { useAuthForm } = await import('../hooks/useAuthForm');

/** The API contract's request keys (spec, "API contract"); anything else is a bug here, not a server's problem. */
const CONTRACT: Record<string, string[]> = {
  '/auth/register': ['email', 'password'],
  '/auth/login': ['email', 'password'],
  '/auth/social/google': ['id_token'],
  '/auth/social/apple': ['id_token', 'first_name', 'last_name', 'authorization_code'],
};
const user = (id: string) => ({
  id, public_id: 'aB3xK9q', email: 'ana@example.com', first_name: '', last_name: '', is_email_verified: true, has_password: true, has_google: false, has_apple: false,
  balance_units: 40, sendable_units: 0, place: null, is_under_13: false, education_level: null, education_level_other: null, level_change_points: 50,
});
let sent: Array<{ path: string; body: Record<string, unknown> }>;
let database: TestDatabase;
const openCodeScreen = vi.fn();

function openForm(tab: 'login' | 'signup') {
  const form = renderHook(() => useAuthForm(openCodeScreen));
  form.result.switchMode(tab);
  form.result.setEmail('  ana@example.com ');
  form.result.setPassword('Reviewer123');
  if (tab === 'signup') form.result.setConfirmation('Reviewer123');
  return form;
}

beforeEach(async () => {
  vi.clearAllMocks();
  database = await openMigratedMemoryDatabase();
  world.database = database;
  world.platform = 'android';
  world.keystoreReads.length = 0;
  world.keystore.clear();
  // As `underAgeBlock.ts` wrote it, a moment ago: the old build would keep sign-up closed for 24 hours.
  world.keystore.set(OLD_REFUSAL_KEY, JSON.stringify({ refusedAt: Date.now() }));
  sent = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      const path = url.replace('http://api.test/v1', '');
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      sent.push({ path, body });
      if (Object.keys(body).some((key) => !CONTRACT[path]?.includes(key))) throw new Error(`${path} was sent ${Object.keys(body).join(', ')}`);
      const result = path === '/auth/register' ? { email: 'ana@example.com', needs_verification: true } : { token: 'jwt-1', token_type: 'bearer', expires_in: 3600, user: user('u1') };
      return new Response(JSON.stringify({ success: true, message: 'OK.', result }), { status: path === '/auth/register' ? 201 : 200 });
    }),
  );
});
afterEach(() => {
  cleanupHooks();
  vi.unstubAllGlobals();
});

/** Lets the real SQLite and fetch promises behind a tap run to their end. */
async function finish(isDone: () => void) {
  await vi.waitFor(isDone);
  await settle();
}

describe('a phone an earlier build refused for being under 11 (AC7)', () => {
  it('Create account: one request with the email and password only, then the code screen (AC1)', async () => {
    const form = openForm('signup');
    expect(form.result.canSubmit).toBe(true);
    form.result.submit();
    await finish(() => expect(openCodeScreen).toHaveBeenCalledExactlyOnceWith({ email: 'ana@example.com', mode: 'signup' }));

    expect(sent).toEqual([{ path: '/auth/register', body: { email: 'ana@example.com', password: 'Reviewer123' } }]);
    expect(form.result.error).toBeNull();
  });

  it.each(['android', 'ios'] as const)('%s: a first Google sign-in is one request, then the session (AC4)', async (os) => {
    world.platform = os;
    openForm('login').result.signInWithGoogle();
    await finish(() => expect(applySession).toHaveBeenCalledOnce());

    expect(sent).toEqual([{ path: '/auth/social/google', body: { id_token: 'google-token' } }]);
    expect(applySession.mock.calls[0][0]).toMatchObject({ kind: 'onboarding' });
  });

  it('iPhone: a first Apple sign-in is one request, then the session (AC4)', async () => {
    world.platform = 'ios';
    openForm('login').result.signInWithApple();
    await finish(() => expect(applySession).toHaveBeenCalledOnce());

    expect(sent).toEqual([{ path: '/auth/social/apple', body: { id_token: 'apple-token', first_name: 'Niña', last_name: 'Peñaflor', authorization_code: 'apple-code' } }]);
  });

  it('an existing account logs in with its email and password as before (AC5)', async () => {
    openForm('login').result.submit();
    await finish(() => expect(applySession).toHaveBeenCalledOnce());

    expect(sent).toEqual([{ path: '/auth/login', body: { email: 'ana@example.com', password: 'Reviewer123' } }]);
  });

  it('nothing reads the old key, and no age is written to the keystore or the database', async () => {
    openForm('login').result.signInWithGoogle();
    await finish(() => expect(applySession).toHaveBeenCalledOnce());

    expect(world.keystoreReads).not.toContain(OLD_REFUSAL_KEY);
    const written = [...world.keystore].filter(([key]) => key !== OLD_REFUSAL_KEY);
    expect(written.length).toBeGreaterThan(0);
    expect(JSON.stringify(written)).not.toMatch(/birth|under|guardian|age_|isUnder/i);
    const columns = await database.getAllAsync<{ name: string }>("SELECT p.name FROM sqlite_master m JOIN pragma_table_info(m.name) p WHERE m.type = 'table'");
    expect(columns.length).toBeGreaterThan(20);
    expect(columns.filter(({ name }) => /birth|guardian|under_13|(^|_)age(_|$)/i.test(name))).toEqual([]);
  });
});
