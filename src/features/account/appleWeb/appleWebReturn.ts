import type { PendingAppleWebSignIn } from './pendingAppleWebSignIn';

/**
 * What Apple's page leaves the app with: a link back to `gradely-reviewer://auth/apple`.
 *
 * The server builds that link and puts one of three things in it: a one-time
 * handoff to redeem, a cancel, or a failure. Anything else that reaches the
 * app on that path is somebody else's link and is ignored.
 */

/** Where the server's callback sends the teacher. The same literal the server holds. */
export const APPLE_RETURN_URL = 'gradely-reviewer://auth/apple';

export type AppleReturn =
  | { kind: 'handoff'; handoff: string; state: string }
  | { kind: 'error'; reason: 'cancelled' | 'expired' | 'failed' }
  | { kind: 'foreign' };

/** A bare query parser: the URL class in React Native has no `searchParams`. */
function queryOf(url: string): Record<string, string> {
  const start = url.indexOf('?');
  if (start === -1) return {};
  const end = url.indexOf('#', start);
  const query = url.slice(start + 1, end === -1 ? undefined : end);
  const out: Record<string, string> = {};
  for (const pair of query.split('&')) {
    if (!pair) continue;
    const eq = pair.indexOf('=');
    const rawKey = eq === -1 ? pair : pair.slice(0, eq);
    const rawValue = eq === -1 ? '' : pair.slice(eq + 1);
    try {
      const key = decodeURIComponent(rawKey.replace(/\+/g, ' '));
      if (!(key in out)) out[key] = decodeURIComponent(rawValue.replace(/\+/g, ' '));
    } catch {
      // A malformed escape is not a link the server made.
      return {};
    }
  }
  return out;
}

/** True when the URL is on the Apple return path, and not merely a longer path that starts the same. */
function isAppleReturn(url: string): boolean {
  if (!url.startsWith(APPLE_RETURN_URL)) return false;
  const next = url.charAt(APPLE_RETURN_URL.length);
  return next === '' || next === '?' || next === '#' || next === '/';
}

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export function parseAppleReturn(url: string): AppleReturn {
  if (!isAppleReturn(url)) return { kind: 'foreign' };

  const query = queryOf(url);

  if (query.error !== undefined) {
    const reason = query.error === 'cancelled' || query.error === 'expired' ? query.error : 'failed';
    return { kind: 'error', reason };
  }

  const { handoff, state } = query;
  if (handoff !== undefined && state !== undefined && TOKEN.test(handoff) && TOKEN.test(state)) {
    return { kind: 'handoff', handoff, state };
  }

  // On the right path but not in a shape the server sends.
  return { kind: 'error', reason: 'failed' };
}

/** Same text, same time whichever character differs, so a wrong state teaches nothing. */
export function stateMatches(expected: string, received: string): boolean {
  if (expected.length !== received.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ received.charCodeAt(i);
  return diff === 0;
}

const APPLE_AUTHORIZE_PREFIX = 'https://appleid.apple.com/auth/authorize?';

/**
 * Whether the address the server gave is Apple's own sign-in page. The browser
 * is only ever opened on that, whatever an answer says.
 */
export function isAppleAuthorizeUrl(url: unknown): url is string {
  return typeof url === 'string' && url.startsWith(APPLE_AUTHORIZE_PREFIX);
}

/** A state or handoff in the form the server makes: 43 URL-safe characters. */
export function isServerToken(value: unknown): value is string {
  return typeof value === 'string' && TOKEN.test(value);
}

/** What to do with a link back, given what this phone was waiting for. */
export type AppleReturnDecision =
  | { action: 'ignore' }
  /** The teacher backed out. No message. */
  | { action: 'silent' }
  | { action: 'error'; reason: 'expired' | 'failed' }
  | { action: 'redeem'; body: { state: string; handoff: string; codeVerifier: string; ageConfirmed?: true }; mode: 'sign_in' | 'link' };

export function decideAppleReturn(
  returned: AppleReturn,
  pending: PendingAppleWebSignIn | null,
  now: number,
  lifetimeMs: number,
): AppleReturnDecision {
  if (returned.kind === 'foreign') return { action: 'ignore' };
  // Nothing was started on this phone, or it was started and already finished.
  if (!pending) return { action: 'ignore' };

  if (returned.kind === 'error') {
    return returned.reason === 'cancelled' ? { action: 'silent' } : { action: 'error', reason: returned.reason };
  }

  const age = now - pending.createdAt;
  if (age < 0 || age > lifetimeMs) return { action: 'error', reason: 'expired' };
  // A link meant for some other attempt, or made up by another app.
  if (!stateMatches(pending.state, returned.state)) return { action: 'error', reason: 'expired' };

  return {
    action: 'redeem',
    body: { state: returned.state, handoff: returned.handoff, codeVerifier: pending.codeVerifier, ...(pending.ageConfirmed ? { ageConfirmed: true as const } : {}) },
    mode: pending.mode,
  };
}
