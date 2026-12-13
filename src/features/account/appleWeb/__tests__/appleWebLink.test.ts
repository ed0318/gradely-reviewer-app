import { beforeEach, describe, expect, it, vi } from 'vitest';

const kept = new Map<string, string>();
vi.mock('expo-secure-store', () => ({
  getItem: (key: string) => kept.get(key) ?? null,
  getItemAsync: async (key: string) => kept.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void kept.set(key, value),
  deleteItemAsync: async (key: string) => void kept.delete(key),
}));
vi.mock('expo-crypto', () => ({ getRandomBytes: (count: number) => new Uint8Array(count).fill(7) }));
const openAuthSessionAsync = vi.fn();
vi.mock('expo-web-browser', () => ({ openAuthSessionAsync }));
const links = vi.hoisted(() => ({ startAppleWebLink: vi.fn(), completeAppleWebLink: vi.fn() }));
vi.mock('@/api/signInLinks', () => links);

const STATE = 's'.repeat(43);
const HANDOFF = 'h'.repeat(43);
const BACK = `gradely-reviewer://auth/apple?handoff=${HANDOFF}&state=${STATE}`;
const AUTHORIZE = 'https://appleid.apple.com/auth/authorize?client_id=x';
const APPLE_LINK = [{ provider: 'apple', email: null, linkedAt: null }];

type Mods = {
  link: typeof import('../appleWebLink');
  stash: typeof import('../appleReturnStash');
  pending: typeof import('../pendingAppleWebSignIn');
};
let m: Mods;
const signal = () => new AbortController().signal;

beforeEach(async () => {
  vi.resetModules();
  kept.clear();
  openAuthSessionAsync.mockReset();
  links.startAppleWebLink.mockReset().mockResolvedValue({ authorizeUrl: AUTHORIZE, state: STATE });
  links.completeAppleWebLink.mockReset().mockResolvedValue(APPLE_LINK);
  m = { link: await import('../appleWebLink'), stash: await import('../appleReturnStash'), pending: await import('../pendingAppleWebSignIn') };
});

describe('linkAppleOnWeb', () => {
  it("runs the trip in link mode and answers with the account's links", async () => {
    openAuthSessionAsync.mockImplementation(async () => {
      expect(m.pending.pendingAppleMode()).toBe('link');
      return { type: 'success', url: BACK };
    });

    expect(await m.link.linkAppleOnWeb(signal())).toEqual({ kind: 'redeemed', value: APPLE_LINK });
    expect(links.completeAppleWebLink).toHaveBeenCalledWith({ state: STATE, handoff: HANDOFF, codeVerifier: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/) }, expect.any(AbortSignal));
  });
});

describe('finishWaitingAppleLink (the app was killed on Apple\'s page)', () => {
  it('finishes a link from the kept return link and the waiting record', async () => {
    await m.pending.savePending({ state: STATE, codeVerifier: 'v'.repeat(43), mode: 'link', createdAt: Date.now() });
    m.stash.stashAppleReturn(BACK);

    expect(await m.link.finishWaitingAppleLink(signal())).toEqual({ kind: 'redeemed', value: APPLE_LINK });
    expect(links.completeAppleWebLink).toHaveBeenCalledTimes(1);
  });

  it("leaves a sign-in's return link for the sign-in screen", async () => {
    await m.pending.savePending({ state: STATE, codeVerifier: 'v'.repeat(43), mode: 'sign_in', createdAt: Date.now() });
    m.stash.stashAppleReturn(BACK);

    expect(await m.link.finishWaitingAppleLink(signal())).toBeNull();
    expect(links.completeAppleWebLink).not.toHaveBeenCalled();
    expect(m.stash.hasAppleReturn()).toBe(true);
    expect(m.pending.pendingAppleMode()).toBe('sign_in');
  });

  it('is nothing when no return link is waiting', async () => {
    await m.pending.savePending({ state: STATE, codeVerifier: 'v'.repeat(43), mode: 'link', createdAt: Date.now() });
    expect(await m.link.finishWaitingAppleLink(signal())).toBeNull();
  });
});
