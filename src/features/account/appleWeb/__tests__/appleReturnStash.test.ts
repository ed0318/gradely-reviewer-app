import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearPending, savePending } from '../pendingAppleWebSignIn';
import { hasAppleReturn, stashAppleReturn, takeAppleReturn } from '../appleReturnStash';
import { redirectSystemPath } from '../../../../../app/+native-intent';

const kept = new Map<string, string>();
vi.mock('expo-secure-store', () => ({
  getItem: (key: string) => kept.get(key) ?? null,
  getItemAsync: async (key: string) => kept.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void kept.set(key, value),
  deleteItemAsync: async (key: string) => void kept.delete(key),
}));

const URL = `gradely-reviewer://auth/apple?handoff=${'h'.repeat(43)}&state=${'s'.repeat(43)}`;
const NOW = 1_800_000_000_000;

beforeEach(async () => {
  void takeAppleReturn();
  await clearPending();
});

describe('the spare link', () => {
  it('is taken once', () => {
    stashAppleReturn(URL, NOW);
    expect(takeAppleReturn(NOW + 1)).toBe(URL);
    expect(takeAppleReturn(NOW + 2)).toBeNull();
  });

  it('is too old after ten minutes', () => {
    stashAppleReturn(URL, NOW);
    expect(takeAppleReturn(NOW + 10 * 60 * 1000 + 1)).toBeNull();
  });

  it('can be looked at without being taken', () => {
    expect(hasAppleReturn(NOW)).toBe(false);
    stashAppleReturn(URL, NOW);
    expect(hasAppleReturn(NOW + 1)).toBe(true);
    expect(hasAppleReturn(NOW + 10 * 60 * 1000 + 1)).toBe(false);
    expect(takeAppleReturn(NOW + 1)).toBe(URL);
  });

  it('keeps no link that is not on the Apple path', () => {
    stashAppleReturn('gradely-reviewer://topic/1', NOW);
    expect(takeAppleReturn(NOW)).toBeNull();
  });
});

describe('redirectSystemPath', () => {
  it('keeps the link out of the router while the app runs', () => {
    expect(redirectSystemPath({ path: URL, initial: false })).toBeNull();
    expect(takeAppleReturn()).toBe(URL);
  });

  it('opens the sign-in screen when the link started the app, and keeps the link for it', () => {
    expect(redirectSystemPath({ path: URL, initial: true })).toBe('/sign-in');
    expect(takeAppleReturn()).toBe(URL);
  });

  it('opens Your profile instead when the trip was a link from there', async () => {
    await savePending({ state: 's'.repeat(43), codeVerifier: 'v'.repeat(43), mode: 'link', createdAt: Date.now() });
    expect(redirectSystemPath({ path: URL, initial: true })).toBe('/settings/profile');
    expect(takeAppleReturn()).toBe(URL);
  });

  it('still opens the sign-in screen for a sign-in trip, and does not navigate while the app runs', async () => {
    await savePending({ state: 's'.repeat(43), codeVerifier: 'v'.repeat(43), mode: 'sign_in', createdAt: Date.now() });
    expect(redirectSystemPath({ path: URL, initial: true })).toBe('/sign-in');
    expect(redirectSystemPath({ path: URL, initial: false })).toBeNull();
  });

  it('leaves every other path alone', () => {
    expect(redirectSystemPath({ path: '/settings/faq', initial: false })).toBe('/settings/faq');
    expect(redirectSystemPath({ path: 'gradely-reviewer://topic/1', initial: true })).toBe('gradely-reviewer://topic/1');
    expect(takeAppleReturn()).toBeNull();
  });
});
