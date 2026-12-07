import { describe, expect, it, vi } from 'vitest';
import {
  APPLE_RETURN_URL,
  decideAppleReturn,
  isAppleAuthorizeUrl,
  isServerToken,
  parseAppleReturn,
  stateMatches,
} from '../appleWebReturn';
import { PENDING_LIFETIME_MS } from '../pendingAppleWebSignIn';

// The lifetime constant lives beside the keystore code; the keystore itself is not used here.
vi.mock('expo-secure-store', () => ({}));

const STATE = 's'.repeat(43);
const HANDOFF = 'h'.repeat(43);
const NOW = 1_800_000_000_000;

const pending = (over: Partial<{ state: string; createdAt: number; mode: 'sign_in' | 'link' }> = {}) => ({
  state: STATE,
  codeVerifier: 'v'.repeat(43),
  mode: 'sign_in' as const,
  createdAt: NOW - 1000,
  ...over,
});

describe('parseAppleReturn', () => {
  it('reads the handoff and state', () => {
    expect(parseAppleReturn(`${APPLE_RETURN_URL}?handoff=${HANDOFF}&state=${STATE}`)).toEqual({
      kind: 'handoff',
      handoff: HANDOFF,
      state: STATE,
    });
  });

  it('reads each error the server sends', () => {
    expect(parseAppleReturn(`${APPLE_RETURN_URL}?error=cancelled&state=${STATE}`)).toEqual({ kind: 'error', reason: 'cancelled' });
    expect(parseAppleReturn(`${APPLE_RETURN_URL}?error=expired`)).toEqual({ kind: 'error', reason: 'expired' });
    expect(parseAppleReturn(`${APPLE_RETURN_URL}?error=failed&state=${STATE}`)).toEqual({ kind: 'error', reason: 'failed' });
  });

  it('treats an error it does not know as a failure', () => {
    expect(parseAppleReturn(`${APPLE_RETURN_URL}?error=access_denied`)).toEqual({ kind: 'error', reason: 'failed' });
  });

  it('prefers an error over a handoff in the same link', () => {
    expect(parseAppleReturn(`${APPLE_RETURN_URL}?error=failed&handoff=${HANDOFF}&state=${STATE}`)).toEqual({ kind: 'error', reason: 'failed' });
  });

  it('is a failure when the path is ours but the query is not what the server sends', () => {
    expect(parseAppleReturn(APPLE_RETURN_URL)).toEqual({ kind: 'error', reason: 'failed' });
    expect(parseAppleReturn(`${APPLE_RETURN_URL}?handoff=${HANDOFF}`)).toEqual({ kind: 'error', reason: 'failed' });
    expect(parseAppleReturn(`${APPLE_RETURN_URL}?handoff=short&state=${STATE}`)).toEqual({ kind: 'error', reason: 'failed' });
    expect(parseAppleReturn(`${APPLE_RETURN_URL}?handoff=${HANDOFF}&state=${'!'.repeat(43)}`)).toEqual({ kind: 'error', reason: 'failed' });
    expect(parseAppleReturn(`${APPLE_RETURN_URL}?handoff=%E0%A4%A&state=${STATE}`)).toEqual({ kind: 'error', reason: 'failed' });
  });

  it('uses the first value when a key repeats, and ignores a fragment', () => {
    const url = `${APPLE_RETURN_URL}?handoff=${HANDOFF}&state=${STATE}&state=${'x'.repeat(43)}#error=failed`;
    expect(parseAppleReturn(url)).toEqual({ kind: 'handoff', handoff: HANDOFF, state: STATE });
  });

  it('ignores every other link, including a longer path that starts the same', () => {
    expect(parseAppleReturn('gradely-reviewer://auth/applesauce?error=failed')).toEqual({ kind: 'foreign' });
    expect(parseAppleReturn('gradely://class/1')).toEqual({ kind: 'foreign' });
    expect(parseAppleReturn('https://evil.test/gradely-reviewer://auth/apple')).toEqual({ kind: 'foreign' });
    expect(parseAppleReturn('')).toEqual({ kind: 'foreign' });
  });
});

describe('stateMatches', () => {
  it('accepts the same state only', () => {
    expect(stateMatches(STATE, STATE)).toBe(true);
    expect(stateMatches(STATE, 's'.repeat(42) + 't')).toBe(false);
    expect(stateMatches(STATE, 's'.repeat(42))).toBe(false);
    expect(stateMatches(STATE, '')).toBe(false);
  });
});

describe('what may be opened and trusted from the server', () => {
  it('opens only Apple’s own sign-in page', () => {
    expect(isAppleAuthorizeUrl('https://appleid.apple.com/auth/authorize?client_id=x')).toBe(true);
    expect(isAppleAuthorizeUrl('http://appleid.apple.com/auth/authorize?client_id=x')).toBe(false);
    expect(isAppleAuthorizeUrl('https://appleid.apple.com.evil.test/auth/authorize?x=1')).toBe(false);
    expect(isAppleAuthorizeUrl('https://evil.test/?u=https://appleid.apple.com/auth/authorize?')).toBe(false);
    expect(isAppleAuthorizeUrl(undefined)).toBe(false);
  });

  it('accepts a state of 43 URL-safe characters only', () => {
    expect(isServerToken(STATE)).toBe(true);
    expect(isServerToken('s'.repeat(44))).toBe(false);
    expect(isServerToken('s'.repeat(42) + '=')).toBe(false);
    expect(isServerToken(null)).toBe(false);
  });
});

describe('decideAppleReturn', () => {
  const handoff = parseAppleReturn(`${APPLE_RETURN_URL}?handoff=${HANDOFF}&state=${STATE}`);
  const decide = (returned: ReturnType<typeof parseAppleReturn>, held = pending() as ReturnType<typeof pending> | null, now = NOW) =>
    decideAppleReturn(returned, held, now, PENDING_LIFETIME_MS);

  it('redeems a handoff whose state matches, with the phone’s own verifier', () => {
    expect(decide(handoff)).toEqual({
      action: 'redeem',
      body: { state: STATE, handoff: HANDOFF, codeVerifier: 'v'.repeat(43) },
      mode: 'sign_in',
    });
  });

  it('refuses a handoff for a different state, and never sends the verifier', () => {
    const other = parseAppleReturn(`${APPLE_RETURN_URL}?handoff=${HANDOFF}&state=${'x'.repeat(43)}`);
    expect(decide(other)).toEqual({ action: 'error', reason: 'expired' });
  });

  it('refuses a handoff after ten minutes, and one from the future', () => {
    expect(decide(handoff, pending({ createdAt: NOW - PENDING_LIFETIME_MS - 1 }))).toEqual({ action: 'error', reason: 'expired' });
    expect(decide(handoff, pending({ createdAt: NOW + 5 }))).toEqual({ action: 'error', reason: 'expired' });
    expect(decide(handoff, pending({ createdAt: NOW - PENDING_LIFETIME_MS }))).toMatchObject({ action: 'redeem' });
  });

  it('does nothing when no sign-in is waiting', () => {
    expect(decide(handoff, null)).toEqual({ action: 'ignore' });
    expect(decide({ kind: 'error', reason: 'cancelled' }, null)).toEqual({ action: 'ignore' });
  });

  it('is silent for a cancel and says why for the other errors', () => {
    expect(decide({ kind: 'error', reason: 'cancelled' })).toEqual({ action: 'silent' });
    expect(decide({ kind: 'error', reason: 'expired' })).toEqual({ action: 'error', reason: 'expired' });
    expect(decide({ kind: 'error', reason: 'failed' })).toEqual({ action: 'error', reason: 'failed' });
  });

  it('ignores a link that is not ours', () => {
    expect(decide({ kind: 'foreign' })).toEqual({ action: 'ignore' });
  });

  it('carries the mode of the attempt, for the link flow', () => {
    expect(decide(handoff, pending({ mode: 'link' }))).toMatchObject({ action: 'redeem', mode: 'link' });
  });
});
