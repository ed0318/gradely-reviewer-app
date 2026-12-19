import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { decodeBase64 } from '@/lib/base64';
import { registerConfirmed } from '@/testing/registerConfirmed';

/** A grown-up's birth month and year: 13 and up whatever day the test runs. */
const ADULT = { birthYear: 1990, birthMonth: 6, isGuardianAgreed: false };

/** GET /account/backup-key on the dummy API, through the real client and area file. */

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
let savedState: unknown = null;
let idCounter = 0;

async function startMockServer() {
  (await import('../mock/mockTransport')).configureMockServer({
    store: { load: () => savedState as never, save: (state) => (savedState = JSON.parse(JSON.stringify(state))) },
    createId: () => `mock-id-${++idCounter}`,
  });
}

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('EXPO_PUBLIC_API_MOCK', '1');
  vi.stubEnv('EXPO_PUBLIC_API_URL', '');
  vi.stubGlobal('__DEV__', true);
  vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 400 });
  secureStore.clear();
  savedState = null;
  await startMockServer();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('GET /account/backup-key', () => {
  it('answers the signed-in account its own 32-byte key', async () => {
    const { signIn } = await import('../auth');
    const { fetchBackupKey } = await import('../backupKey');
    const user = await signIn('ana@example.com', 'reviewer123');
    const grant = await fetchBackupKey();
    expect(grant.accountId).toBe(user.id);
    expect(decodeBase64(grant.backupKeyBase64)).toHaveLength(32);
  });

  it('gives two accounts two different keys', async () => {
    const { signIn } = await import('../auth');
    const { fetchBackupKey } = await import('../backupKey');
    await signIn('ana@example.com', 'reviewer123');
    const ana = await fetchBackupKey();
    await signIn('ben@example.com', 'reviewer123');
    const ben = await fetchBackupKey();
    expect(ben.accountId).not.toBe(ana.accountId);
    expect(ben.backupKeyBase64).not.toBe(ana.backupKeyBase64);
  });

  it('is the key the hand-over derives its file key from', async () => {
    const { signIn } = await import('../auth');
    const { fetchBackupKey } = await import('../backupKey');
    const { confirmHandover } = await import('../handover');
    const { deriveBackupFileKey } = await import('@/features/backup/backupEnvelope');
    const { encodeBase64 } = await import('@/lib/base64');
    await signIn('ana@example.com', 'reviewer123');
    const grant = await fetchBackupKey();
    await signIn('ben@example.com', 'reviewer123');
    const salt = new Uint8Array(16).fill(5);
    const handover = await confirmHandover({ ownerId: grant.accountId, code: '123456', saltBase64: encodeBase64(salt) });
    expect(handover.fileKey).toBe(encodeBase64(deriveBackupFileKey(decodeBase64(grant.backupKeyBase64), salt, grant.accountId)));
  });

  it('keeps each key across a restart of the dummy server, for a new account too', async () => {
    const { fetchBackupKey } = await import('../backupKey');
    await registerConfirmed({ email: 'carlo@example.com', password: 'reviewer123', declaredAge: ADULT });
    const before = await fetchBackupKey();

    (await import('../mock/mockTransport')).resetMockServer();
    const { signIn } = await import('../auth');
    await signIn('carlo@example.com', 'reviewer123');
    expect(await fetchBackupKey()).toEqual(before);

    vi.resetModules();
    await startMockServer();
    const reloaded = await import('../auth');
    const { fetchBackupKey: fetchAgain } = await import('../backupKey');
    await reloaded.signIn('carlo@example.com', 'reviewer123');
    expect(await fetchAgain()).toEqual(before);
  });

  it('refuses a signed-out phone with the standard 401', async () => {
    const { fetchBackupKey } = await import('../backupKey');
    await expect(fetchBackupKey()).rejects.toMatchObject({ status: 401, code: 'unauthenticated' });
  });
});
