import { fetchMe, toAccountUser, type AccountUser, type AppleWebStart, type UserPayload } from './auth';
import { requestResult } from './client';

/**
 * The calls behind Settings → Your profile → Connected sign-ins.
 *
 * Every one needs the signed-in session: a link is made on the account that is open, never found by email. Each throws
 * what `requestResult` throws; the screen's words for it live in `features/profile/signInLinkOutcome`. `signal` stops
 * the request when the screen goes away.
 *
 * The server keeps no list of links: `/me` says whether each provider is linked, and every link or move answers with
 * that same account. So a row is `{ provider, email: null }`, the "linked, no address" row of gradely-app's.
 */

export type LinkProvider = 'apple' | 'google';

export type SignInLink = {
  provider: LinkProvider;
  /** The address the provider gave. Reviewer does not keep it, so always null. */
  email: string | null;
  /** ISO-8601 UTC. Reviewer does not keep it, so always null. */
  linkedAt: string | null;
};

/** The links an account has: Apple, then Google. */
export function linksOf(account: Pick<AccountUser, 'hasApple' | 'hasGoogle'>): SignInLink[] {
  const links: SignInLink[] = [];
  if (account.hasApple) links.push({ provider: 'apple', email: null, linkedAt: null });
  if (account.hasGoogle) links.push({ provider: 'google', email: null, linkedAt: null });
  return links;
}

export async function fetchSignInLinks(signal: AbortSignal): Promise<SignInLink[]> {
  return linksOf(await fetchMe(signal));
}

/** A one-time nonce for the iPhone sheet, so the token it returns is fresh. */
export async function fetchAppleNonce(signal: AbortSignal): Promise<{ nonce: string }> {
  const answer = await requestResult<{ nonce: string }>('/account/sign-ins/apple/nonce', { method: 'POST', signal });
  return { nonce: answer.nonce };
}

export type LinkBody = {
  provider: LinkProvider;
  token: string;
  /** Apple's one-time code from the iPhone sheet, which the server trades for the token it revokes on deletion. Sent for `apple` only. */
  authorizationCode?: string | null;
};

export async function linkSignIn(body: LinkBody, signal: AbortSignal): Promise<SignInLink[]> {
  const answer = await requestResult<UserPayload>('/account/sign-ins', {
    method: 'POST',
    body: {
      provider: body.provider,
      id_token: body.token,
      ...(body.provider === 'apple' ? { authorization_code: body.authorizationCode ?? null } : {}),
    },
    signal,
  });
  return linksOf(toAccountUser(answer));
}

/** The student said yes to deleting the empty account; the server re-checks that it still is. */
export async function moveSignIn(moveToken: string, signal: AbortSignal): Promise<SignInLink[]> {
  const answer = await requestResult<UserPayload>('/account/sign-ins/move', { method: 'POST', body: { move_token: moveToken }, signal });
  return linksOf(toAccountUser(answer));
}

/** Android's Apple link, first call. Same answer as the sign-in start. */
export async function startAppleWebLink(codeChallenge: string, signal: AbortSignal): Promise<AppleWebStart> {
  const start = await requestResult<{ authorize_url: string; state: string }>('/account/sign-ins/apple/web', {
    method: 'POST',
    body: { code_challenge: codeChallenge, code_challenge_method: 'S256' },
    signal,
  });
  return { authorizeUrl: start.authorize_url, state: start.state };
}

/**
 * Android's Apple link, last call: the handoff and the phone's secret for the updated account.
 *
 * Takes no cancel from the caller, on purpose: the handoff is spent the moment the server receives it, so stopping the
 * request halfway would burn it and leave the link half-done. Only the request's own timeout applies; the screen drops
 * the result if it is gone.
 */
export async function completeAppleWebLink(body: { state: string; handoff: string; codeVerifier: string }): Promise<SignInLink[]> {
  const answer = await requestResult<UserPayload>('/account/sign-ins/apple/web/complete', {
    method: 'POST',
    body: { state: body.state, handoff: body.handoff, code_verifier: body.codeVerifier },
  });
  return linksOf(toAccountUser(answer));
}
