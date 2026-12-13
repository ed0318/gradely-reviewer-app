import { deleteMockAccount } from './mockAccountDeletion';
import type { MockAnswer, MockContext } from './mockServer';
import type { MockUser } from './mockState';
import { newMockToken, TOKEN, verifierMatchesChallenge } from './mockTokens';
import { toUserPayload } from './mockUserPayload';

/**
 * The dummy server's Connected sign-ins (docs/specs/reviewer-connected-sign-ins.md, API contract): link Google or
 * Apple to the signed-in account, never by email; refuse when the identity owns another account; offer to delete
 * that account when it is empty (D6); one move token, once, within ten minutes.
 *
 * The dummy has no real providers, so any token is accepted, and each provider is one fixed identity: whichever
 * account has it linked (`hasGoogle`, `hasApple`) is the one that provider's dummy sign-in opens.
 */

type Provider = 'google' | 'apple';

const NONCE_LIFETIME_MS = 10 * 60 * 1000;
const MOVE_LIFETIME_MS = 10 * 60 * 1000;

type PendingMove = { userId: string; otherId: string; provider: Provider; expiresAt: number };
/** In memory, like the server's cache: gone on a reload, which a move token may be. */
const pendingMoves = new Map<string, PendingMove>();

const ok = (result: unknown): MockAnswer => ({ status: 200, body: { success: true, message: 'Sign-in linked.', result } });
const refuse = (status: number, code: string, message: string, data?: Record<string, unknown>, errors?: Record<string, string[]>): MockAnswer => ({
  status,
  body: { success: false, code, message, ...(errors ? { errors } : {}), ...(data ? { data } : {}) },
});

const isProvider = (value: unknown): value is Provider => value === 'google' || value === 'apple';
const hasIdentity = (user: MockUser, provider: Provider) => (provider === 'google' ? user.hasGoogle : user.hasApple);

/** D6: no points used, nothing bought, never sent or received, setup not finished. */
function isEmptyAccount(context: MockContext, user: MockUser): boolean {
  const { state } = context;
  const rows = state.transactions.filter((row) => row.userId === user.id);
  const welcome = rows.filter((row) => row.type === 'welcome_bonus');
  return (
    rows.length === welcome.length &&
    welcome.length <= 1 &&
    user.sendableUnits === 0 &&
    user.balanceUnits === (welcome[0]?.units ?? 0) &&
    !state.storePurchases.some((purchase) => purchase.userId === user.id) &&
    !state.transfers.some((transfer) => transfer.senderId === user.id || transfer.recipientPublicId === user.publicId) &&
    !state.adTokens.some((token) => token.userId === user.id) &&
    user.place === null
  );
}

/** The account that already owns this provider's identity, when it is not the signed-in one. */
function otherOwner(context: MockContext, signedIn: MockUser, provider: Provider): MockUser | null {
  return context.state.users.find((user) => user.id !== signedIn.id && hasIdentity(user, provider)) ?? null;
}

function setIdentity(user: MockUser, provider: Provider): void {
  if (provider === 'google') user.hasGoogle = true;
  else user.hasApple = true;
}

function linkOrOffer(context: MockContext, signedIn: MockUser, provider: Provider): MockAnswer {
  const other = otherOwner(context, signedIn, provider);
  if (!other) {
    setIdentity(signedIn, provider);
    return ok(toUserPayload(signedIn));
  }
  if (!isEmptyAccount(context, other)) return refuse(409, 'identity_taken', 'That account already has its own sign-in.', { provider, can_move: false });
  const moveToken = newMockToken(context);
  const expiresAt = context.now().getTime() + MOVE_LIFETIME_MS;
  pendingMoves.set(moveToken, { userId: signedIn.id, otherId: other.id, provider, expiresAt });
  return refuse(409, 'identity_taken', 'That account already has its own sign-in.', { provider, can_move: true, move_token: moveToken, expires_at: new Date(expiresAt).toISOString() });
}

export function issueMockAppleNonce(context: MockContext): MockAnswer {
  return ok({ nonce: newMockToken(context), expires_at: new Date(context.now().getTime() + NONCE_LIFETIME_MS).toISOString() });
}

export function linkMockIdentity(context: MockContext, signedIn: MockUser, body: Record<string, unknown>): MockAnswer {
  const token = typeof body.id_token === 'string' ? body.id_token : '';
  if (!isProvider(body.provider)) return refuse(422, 'validation_failed', 'The selected provider is invalid.', undefined, { provider: ['The selected provider is invalid.'] });
  if (!token || token.length > 4096) return refuse(422, 'validation_failed', 'The id token field is required.', undefined, { id_token: ['The id token field is required.'] });
  // Apple's one-time code is optional and only read for Apple; the dummy has no Apple to trade it with, so it is checked and dropped.
  const code = body.authorization_code;
  if (body.provider === 'apple' && code !== undefined && code !== null && (typeof code !== 'string' || code.length > 1024)) {
    return refuse(422, 'validation_failed', 'The authorization code field is invalid.', undefined, { authorization_code: ['The authorization code field is invalid.'] });
  }
  // Already on this account: the same answer, nothing changes.
  if (hasIdentity(signedIn, body.provider)) return ok(toUserPayload(signedIn));
  return linkOrOffer(context, signedIn, body.provider);
}

export function moveMockIdentity(context: MockContext, signedIn: MockUser, body: Record<string, unknown>): MockAnswer {
  const moveToken = typeof body.move_token === 'string' ? body.move_token : '';
  if (!TOKEN.test(moveToken)) return refuse(422, 'validation_failed', 'The move token field must be 43 characters.', undefined, { move_token: ['The move token field must be 43 characters.'] });
  const move = pendingMoves.get(moveToken);
  pendingMoves.delete(moveToken);
  if (!move || move.userId !== signedIn.id || context.now().getTime() > move.expiresAt) return refuse(422, 'move_expired', 'That took too long. Start again.');
  const other = context.state.users.find((user) => user.id === move.otherId);
  if (!other || !hasIdentity(other, move.provider) || !isEmptyAccount(context, other)) {
    return refuse(409, 'identity_taken', 'That account changed.', { provider: move.provider, can_move: false });
  }
  deleteMockAccount(context.state, other);
  setIdentity(signedIn, move.provider);
  return ok(toUserPayload(signedIn));
}

export function startMockAppleLink(context: MockContext, body: Record<string, unknown>): MockAnswer {
  const codeChallenge = typeof body.code_challenge === 'string' ? body.code_challenge.trim() : '';
  if (!TOKEN.test(codeChallenge) || body.code_challenge_method !== 'S256') {
    return refuse(422, 'validation_failed', 'The code challenge field is invalid.', undefined, { code_challenge: ['The code challenge field is invalid.'] });
  }
  const attemptState = newMockToken(context);
  context.state.appleWebAttempts.push({ state: attemptState, codeChallenge, purpose: 'link' });
  const authorizeUrl = `https://appleid.apple.com/auth/authorize?client_id=ph.gradely.reviewer.signin&state=${attemptState}`;
  return { status: 200, body: { success: true, message: 'Apple linking started.', result: { authorize_url: authorizeUrl, state: attemptState } } };
}

export function completeMockAppleLink(context: MockContext, signedIn: MockUser, body: Record<string, unknown>): MockAnswer {
  const { state } = context;
  const attempt = state.appleWebAttempts.find((candidate) => candidate.state === body.state && candidate.purpose === 'link');
  if (!attempt) return refuse(422, 'apple_sign_in_expired', 'That Apple sign-in took too long. Try again.');
  // The handoff is single use, whatever the answer. As on the server, every failure here is one answer: `apple_sign_in_expired`.
  state.appleWebAttempts = state.appleWebAttempts.filter((candidate) => candidate !== attempt);
  const handoff = typeof body.handoff === 'string' ? body.handoff : '';
  const verifier = typeof body.code_verifier === 'string' ? body.code_verifier : '';
  if (!TOKEN.test(handoff) || !verifierMatchesChallenge(verifier, attempt.codeChallenge)) return refuse(422, 'apple_sign_in_expired', 'That Apple sign-in took too long. Try again.');
  if (hasIdentity(signedIn, 'apple')) return ok(toUserPayload(signedIn));
  return linkOrOffer(context, signedIn, 'apple');
}
