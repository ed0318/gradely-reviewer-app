import { beforeEach, describe, expect, it, vi } from 'vitest';
import { encodeBase64 } from '@/lib/base64';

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

const fetchBackupKey = vi.fn<() => Promise<{ accountId: string; backupKeyBase64: string }>>();
vi.mock('@/api/backupKey', () => ({ fetchBackupKey: () => fetchBackupKey() }));

const ANA = 'account-ana';
const KEY_BASE64 = encodeBase64(new Uint8Array(32).fill(7));
const OTHER_KEY_BASE64 = encodeBase64(new Uint8Array(32).fill(8));

async function signInAs(accountId: string | null) {
  if (accountId) secureStore.set('reviewer.account', JSON.stringify({ id: accountId, email: 'a@example.com', firstName: 'A', lastName: 'B' }));
}

/** Errors come from the module instance the code under test uses, which each reset replaces. */
async function freshErrors() {
  return import('@/api/errors');
}

beforeEach(() => {
  vi.resetModules();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  secureStore.clear();
  fetchBackupKey.mockReset();
});

describe('the backup key on this phone', () => {
  it('fetches the key once, keeps it in SecureStore as account|key, and reads it from there after (D4)', async () => {
    await signInAs(ANA);
    fetchBackupKey.mockResolvedValue({ accountId: ANA, backupKeyBase64: KEY_BASE64 });
    const { readBackupIdentity } = await import('../backupIdentity');

    expect(await readBackupIdentity()).toEqual({ accountId: ANA, key: new Uint8Array(32).fill(7) });
    expect(secureStore.get('reviewer.backupKey')).toBe(`${ANA}|${KEY_BASE64}`);

    fetchBackupKey.mockRejectedValue(new (await freshErrors()).OfflineError());
    expect((await readBackupIdentity())?.key).toEqual(new Uint8Array(32).fill(7));
    expect(fetchBackupKey).toHaveBeenCalledTimes(1);
  });

  it('has no key when offline and none was kept, so a backup cannot be made (AC7)', async () => {
    await signInAs(ANA);
    fetchBackupKey.mockRejectedValue(new (await freshErrors()).OfflineError());
    const { readBackupIdentity } = await import('../backupIdentity');
    expect(await readBackupIdentity()).toBeNull();
    expect(secureStore.has('reviewer.backupKey')).toBe(false);
  });

  it('has no key when nobody is signed in', async () => {
    const { readBackupIdentity } = await import('../backupIdentity');
    expect(await readBackupIdentity()).toBeNull();
    expect(fetchBackupKey).not.toHaveBeenCalled();
  });

  it('ignores a cached key that belongs to another account, and one that is not 32 bytes', async () => {
    await signInAs(ANA);
    secureStore.set('reviewer.backupKey', `account-ben|${OTHER_KEY_BASE64}`);
    fetchBackupKey.mockResolvedValue({ accountId: ANA, backupKeyBase64: KEY_BASE64 });
    const { readBackupIdentity } = await import('../backupIdentity');
    expect((await readBackupIdentity())?.key).toEqual(new Uint8Array(32).fill(7));

    vi.resetModules();
    secureStore.set('reviewer.backupKey', `${ANA}|${encodeBase64(new Uint8Array(5))}`);
    const again = await import('../backupIdentity');
    expect((await again.readBackupIdentity())?.key).toEqual(new Uint8Array(32).fill(7));
  });

  it('does not keep an answer that names a different account', async () => {
    await signInAs(ANA);
    fetchBackupKey.mockResolvedValue({ accountId: 'account-ben', backupKeyBase64: KEY_BASE64 });
    const { readBackupIdentity } = await import('../backupIdentity');
    expect(await readBackupIdentity()).toBeNull();
    expect(secureStore.has('reviewer.backupKey')).toBe(false);
  });

  it('says the service is not ready when it has no such endpoint, but still uses a key already kept', async () => {
    await signInAs(ANA);
    fetchBackupKey.mockRejectedValue(new (await freshErrors()).ApiError(404, 'not_found', 'That page does not exist.'));
    const { readBackupIdentity, readFreshBackupIdentity } = await import('../backupIdentity');
    await expect(readBackupIdentity()).rejects.toMatchObject({ code: 'key-not-ready' });
    await expect(readFreshBackupIdentity()).rejects.toMatchObject({ code: 'key-not-ready' });

    secureStore.set('reviewer.backupKey', `${ANA}|${KEY_BASE64}`);
    vi.resetModules();
    const kept = await import('../backupIdentity');
    expect((await kept.readFreshBackupIdentity())?.key).toEqual(new Uint8Array(32).fill(7));
  });
});

describe('restoring online and offline (AC18)', () => {
  it('reads the key fresh first when online, and keeps what it got', async () => {
    await signInAs(ANA);
    secureStore.set('reviewer.backupKey', `${ANA}|${KEY_BASE64}`);
    fetchBackupKey.mockResolvedValue({ accountId: ANA, backupKeyBase64: OTHER_KEY_BASE64 });
    const { readFreshBackupIdentity } = await import('../backupIdentity');
    expect((await readFreshBackupIdentity())?.key).toEqual(new Uint8Array(32).fill(8));
    expect(secureStore.get('reviewer.backupKey')).toBe(`${ANA}|${OTHER_KEY_BASE64}`);
  });

  it('falls back to the key on the phone when offline', async () => {
    await signInAs(ANA);
    secureStore.set('reviewer.backupKey', `${ANA}|${KEY_BASE64}`);
    fetchBackupKey.mockRejectedValue(new (await freshErrors()).OfflineError());
    const { readFreshBackupIdentity } = await import('../backupIdentity');
    expect((await readFreshBackupIdentity())?.key).toEqual(new Uint8Array(32).fill(7));
  });
});

describe('forgetting the key', () => {
  it('clears it from memory and SecureStore, so a sign-out leaves none behind', async () => {
    await signInAs(ANA);
    fetchBackupKey.mockResolvedValue({ accountId: ANA, backupKeyBase64: KEY_BASE64 });
    const { readBackupIdentity, forgetBackupIdentity } = await import('../backupIdentity');
    await readBackupIdentity();
    await forgetBackupIdentity();
    expect(secureStore.has('reviewer.backupKey')).toBe(false);
    fetchBackupKey.mockRejectedValue(new (await freshErrors()).OfflineError());
    expect(await readBackupIdentity()).toBeNull();
  });

  it('is done by ending the session, whatever the reason', async () => {
    secureStore.set('reviewer.backupKey', `${ANA}|${KEY_BASE64}`);
    const { endSession } = await import('@/api/session');
    await endSession('refused');
    expect(secureStore.has('reviewer.backupKey')).toBe(false);
  });
});
