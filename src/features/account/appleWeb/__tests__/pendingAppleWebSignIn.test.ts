import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.mock('expo-secure-store', () => ({
  getItem: (key: string) => store.get(key) ?? null,
  getItemAsync: async (key: string) => store.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void store.set(key, value),
  deleteItemAsync: async (key: string) => void store.delete(key),
}));

const NOW = 1_800_000_000_000;
const record = { state: 's'.repeat(43), codeVerifier: 'v'.repeat(43), mode: 'sign_in' as const, createdAt: NOW };

let pendingModule: typeof import('../pendingAppleWebSignIn');

beforeEach(async () => {
  // Only the clock is faked: the record is "made now", and the stand-in
  // keystore needs no timers.
  vi.useFakeTimers({ toFake: ['Date', 'performance'] });
  vi.setSystemTime(NOW);
  vi.resetModules();
  store.clear();
  pendingModule = await import('../pendingAppleWebSignIn');
});

afterEach(() => vi.useRealTimers());

describe('isPendingFresh', () => {
  it('lasts ten minutes', () => {
    const { isPendingFresh, PENDING_LIFETIME_MS } = pendingModule;
    expect(isPendingFresh(record, NOW)).toBe(true);
    expect(isPendingFresh(record, NOW + PENDING_LIFETIME_MS)).toBe(true);
    expect(isPendingFresh(record, NOW + PENDING_LIFETIME_MS + 1)).toBe(false);
  });

  it('does not trust a record made in the future', () => {
    expect(pendingModule.isPendingFresh(record, NOW - 1)).toBe(false);
  });
});

describe('parsePending', () => {
  it('reads what it wrote', () => {
    expect(pendingModule.parsePending(JSON.stringify(record))).toEqual(record);
  });

  it('rejects anything else', () => {
    const { parsePending } = pendingModule;
    expect(parsePending(null)).toBeNull();
    expect(parsePending('')).toBeNull();
    expect(parsePending('not json')).toBeNull();
    expect(parsePending('[]')).toBeNull();
    expect(parsePending(JSON.stringify({ ...record, mode: 'other' }))).toBeNull();
    expect(parsePending(JSON.stringify({ ...record, createdAt: 'now' }))).toBeNull();
    expect(parsePending(JSON.stringify({ state: 'x' }))).toBeNull();
  });
});

describe('the record in the keystore', () => {
  it('is taken once and then gone, in memory and in the keystore', async () => {
    await pendingModule.savePending(record);
    expect(store.size).toBe(1);

    expect(await pendingModule.takePending()).toEqual(record);
    expect(store.size).toBe(0);
    expect(await pendingModule.takePending()).toBeNull();
  });

  it('survives a restart: a new process finds what the last one saved', async () => {
    await pendingModule.savePending(record);
    vi.resetModules();
    const fresh = await import('../pendingAppleWebSignIn');

    expect(await fresh.takePending()).toEqual(record);
    expect(await fresh.takePending()).toBeNull();
  });

  it('is gone after clearPending', async () => {
    await pendingModule.savePending(record);
    await pendingModule.clearPending();

    expect(store.size).toBe(0);
    expect(await pendingModule.takePending()).toBeNull();
  });

  it('ignores a stored value another version wrote', async () => {
    store.set('gradely-reviewer.appleWebSignIn', '{"state":1}');
    expect(await pendingModule.takePending()).toBeNull();
  });
});

describe('a record past its ten minutes', () => {
  const lateBy = (ms: number) => {
    vi.setSystemTime(NOW + pendingModule.PENDING_LIFETIME_MS + ms);
  };

  it('is not reported as waiting, from memory or from the keystore on a cold start', async () => {
    await pendingModule.savePending({ ...record, mode: 'link' });
    lateBy(1);
    expect(pendingModule.pendingAppleMode()).toBeNull();

    vi.resetModules();
    const fresh = await import('../pendingAppleWebSignIn');
    expect(fresh.pendingAppleMode()).toBeNull();
  });

  it('is still waiting at exactly ten minutes', async () => {
    await pendingModule.savePending(record);
    lateBy(0);

    expect(pendingModule.pendingAppleMode()).toBe('sign_in');
  });

  it('is still spent when a link comes back for it, so the late link is worded and never redeemed', async () => {
    await pendingModule.savePending(record);
    lateBy(1);

    const taken = await pendingModule.takePending('sign_in');
    expect(taken).toEqual(record);
    expect(pendingModule.isPendingFresh(taken ?? record, Date.now())).toBe(false);
    expect(store.size).toBe(0);
    expect(await pendingModule.takePending()).toBeNull();
  });
});

describe('which kind of attempt is waiting', () => {
  const linkRecord = { ...record, mode: 'link' as const };

  it('is told apart without taking anything, from the keystore on a cold start', () => {
    store.set('gradely-reviewer.appleWebSignIn', JSON.stringify(linkRecord));
    expect(pendingModule.pendingAppleMode()).toBe('link');
    expect(store.size).toBe(1);
  });

  it('says none when nothing, or something unreadable, is kept', () => {
    expect(pendingModule.pendingAppleMode()).toBeNull();
    store.set('gradely-reviewer.appleWebSignIn', 'not json');
    expect(pendingModule.pendingAppleMode()).toBeNull();
  });

  it('reads the memory copy once there is one', async () => {
    await pendingModule.savePending(linkRecord);
    expect(pendingModule.pendingAppleMode()).toBe('link');
    await pendingModule.clearPending();
    expect(pendingModule.pendingAppleMode()).toBeNull();
  });

  it('is taken only by the kind that was asked for, and left alone by the other', async () => {
    await pendingModule.savePending(linkRecord);

    expect(await pendingModule.takePending('sign_in')).toBeNull();
    expect(store.size).toBe(1);
    expect(pendingModule.pendingAppleMode()).toBe('link');

    expect(await pendingModule.takePending('link')).toEqual(linkRecord);
    expect(store.size).toBe(0);
  });
});
