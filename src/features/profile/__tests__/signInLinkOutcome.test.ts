import { describe, expect, it } from 'vitest';

import { ApiError, OfflineError, RequestCancelledError } from '@/api/errors';

const { appleWebLinkOutcome, linkFailureOutcome, isOfflineFailure } = await import('../signInLinkOutcome');
const { LINK_COPY } = await import('../signInLinkCopy');

const refusal = (status: number, code = 'server_error', data?: unknown, message = 'server words') =>
  new ApiError(status, code as ApiError['code'], message, null, null, data);

describe('linkFailureOutcome', () => {
  it('offers to delete the other account when the server says it may, for the provider it names', () => {
    const err = refusal(409, 'identity_taken', { provider: 'google', can_move: true, move_token: 't'.repeat(43) });
    expect(linkFailureOutcome(err, 'apple', 'link')).toEqual({ kind: 'move', provider: 'google', moveToken: 't'.repeat(43) });
  });

  it('refuses plainly when the other account is not empty', () => {
    const err = refusal(409, 'identity_taken', { provider: 'google', can_move: false });
    expect(linkFailureOutcome(err, 'google', 'link')).toMatchObject({
      kind: 'notice',
      title: 'This Google account cannot be linked',
    });
    expect(linkFailureOutcome(err, 'google', 'link')).toMatchObject({ body: expect.stringContaining('Nothing was changed.') });
  });

  it('names the Apple Account for Apple, never the Apple ID', () => {
    const outcome = linkFailureOutcome(refusal(409, 'identity_taken', { can_move: false }), 'apple', 'link');
    expect(outcome).toMatchObject({ title: 'This Apple Account cannot be linked' });
    expect(JSON.stringify(outcome)).not.toContain('Apple ID');
  });

  it('does not offer to move without a usable token, whatever can_move says', () => {
    for (const data of [{ can_move: true }, { can_move: true, move_token: '' }, { can_move: true, move_token: 5 }, null, 'x']) {
      expect(linkFailureOutcome(refusal(409, 'identity_taken', data), 'google', 'link').kind).toBe('notice');
    }
  });

  it('says the account changed when a confirmed move is refused, and never offers a second move', () => {
    const again = refusal(409, 'identity_taken', { provider: 'google', can_move: true, move_token: 't'.repeat(43) });
    expect(linkFailureOutcome(again, 'google', 'move')).toMatchObject({ kind: 'notice', title: 'That account changed' });
    expect(linkFailureOutcome(refusal(409, 'identity_taken', { can_move: false }), 'google', 'move')).toMatchObject({
      title: 'That account changed',
    });
  });

  it('words each code', () => {
    expect(linkFailureOutcome(refusal(409, 'provider_already_linked'), 'google', 'link')).toMatchObject({
      title: 'This account is already linked',
      body: 'This account is already connected to another Google account. Only one can be linked.',
    });
    expect(linkFailureOutcome(refusal(422, 'link_proof_invalid'), 'google', 'link')).toMatchObject({ title: 'Google sign-in not confirmed' });
    expect(linkFailureOutcome(refusal(422, 'link_proof_invalid'), 'apple', 'link')).toMatchObject({ title: 'Apple sign-in not confirmed' });
    expect(linkFailureOutcome(refusal(422, 'move_expired'), 'google', 'move')).toMatchObject({ title: 'That took too long' });
    expect(linkFailureOutcome(refusal(422, 'apple_sign_in_expired'), 'apple', 'link')).toEqual({
      kind: 'notice',
      title: null,
      body: LINK_COPY.expiredApple,
    });
    expect(linkFailureOutcome(refusal(503, 'apple_web_unavailable'), 'apple', 'link')).toMatchObject({ body: LINK_COPY.unavailable });
  });

  it('words each status, without a title', () => {
    const plain = (status: number) => linkFailureOutcome(refusal(status), 'google', 'link');
    expect(plain(401)).toEqual({ kind: 'notice', title: null, body: LINK_COPY.signedOut });
    expect(plain(403)).toMatchObject({ body: LINK_COPY.inactive });
    expect(plain(429)).toMatchObject({ body: LINK_COPY.throttle });
    expect(plain(500)).toMatchObject({ body: LINK_COPY.server });
    expect(plain(503)).toMatchObject({ body: LINK_COPY.server });
  });

  it('is silent when the request was cancelled because the screen went', () => {
    expect(linkFailureOutcome(new RequestCancelledError(), 'google', 'link')).toEqual({ kind: 'cancelled' });
  });

  it('shows the network line when offline, and a plain line for anything else', () => {
    expect(linkFailureOutcome(new OfflineError(), 'google', 'link')).toMatchObject({ body: LINK_COPY.offlineTap });
    expect(linkFailureOutcome(new Error('boom'), 'google', 'link')).toMatchObject({ body: LINK_COPY.generic });
    expect(isOfflineFailure(new OfflineError())).toBe(true);
    expect(isOfflineFailure(refusal(500))).toBe(false);
  });

  it('falls back to the server words only for an answer it has none for', () => {
    expect(linkFailureOutcome(refusal(422, 'something_new', undefined, 'Try something else.'), 'google', 'link')).toMatchObject({
      body: 'Try something else.',
    });
  });
});

describe('appleWebLinkOutcome', () => {
  const links = [{ provider: 'apple' as const, email: null, linkedAt: null }];

  it('links in place from the answer', () => {
    expect(appleWebLinkOutcome({ kind: 'redeemed', value: links })).toEqual({ kind: 'linked', provider: 'apple', links });
  });

  it('is silent when the student closed the page or the link was not for this attempt', () => {
    expect(appleWebLinkOutcome({ kind: 'silent' })).toEqual({ kind: 'cancelled' });
    expect(appleWebLinkOutcome({ kind: 'ignored' })).toEqual({ kind: 'cancelled' });
  });

  it('words a late or unusable return, and a thrown call', () => {
    expect(appleWebLinkOutcome({ kind: 'expired' })).toMatchObject({ body: LINK_COPY.expiredApple });
    expect(appleWebLinkOutcome({ kind: 'failed' })).toMatchObject({ title: 'Apple sign-in not confirmed' });
    expect(appleWebLinkOutcome({ kind: 'threw', err: refusal(429) })).toMatchObject({ body: LINK_COPY.throttle });
    expect(
      appleWebLinkOutcome({
        kind: 'threw',
        err: refusal(409, 'identity_taken', { provider: 'apple', can_move: true, move_token: 'm'.repeat(43) }),
      }),
    ).toEqual({ kind: 'move', provider: 'apple', moveToken: 'm'.repeat(43) });
  });
});
