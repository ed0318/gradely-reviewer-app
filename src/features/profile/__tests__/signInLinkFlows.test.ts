import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/errors';

const platform = vi.hoisted(() => ({ OS: 'ios' as 'ios' | 'android' }));
vi.mock('react-native', () => ({ Platform: platform }));

const proof = vi.hoisted(() => ({ requestGoogleLinkToken: vi.fn(), requestAppleLinkToken: vi.fn() }));
vi.mock('../providerLinkProof', () => proof);

const api = vi.hoisted(() => ({ fetchAppleNonce: vi.fn(), linkSignIn: vi.fn(), moveSignIn: vi.fn() }));
vi.mock('@/api/signInLinks', () => api);

const web = vi.hoisted(() => ({ linkAppleOnWeb: vi.fn(), finishWaitingAppleLink: vi.fn() }));
vi.mock('@/features/account/appleWeb/appleWebLink', () => web);

vi.mock('@/features/account/socialSignIn', () => ({
  providerErrorMessage: (error: unknown) => (error instanceof Error && error.name === 'ProviderMessageError' ? error.message : null),
}));

const { confirmMove, linkProvider, resumeAppleLink } = await import('../signInLinkFlows');

const signal = new AbortController().signal;
const googleLinks = [{ provider: 'google', email: null, linkedAt: null }];
const refusal = (status: number, code: string, data?: unknown) => new ApiError(status, code as ApiError['code'], 'server words', null, null, data);

beforeEach(() => {
  vi.clearAllMocks();
  platform.OS = 'ios';
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('Google', () => {
  it('links with the token Google gave, and answers with the list from the server', async () => {
    proof.requestGoogleLinkToken.mockResolvedValue('google-id-token');
    api.linkSignIn.mockResolvedValue(googleLinks);

    expect(await linkProvider('google', signal)).toEqual({ kind: 'linked', provider: 'google', links: googleLinks });
    expect(api.linkSignIn).toHaveBeenCalledWith({ provider: 'google', token: 'google-id-token' }, signal);
  });

  it('is silent when the student backs out of the chooser: nothing is sent', async () => {
    proof.requestGoogleLinkToken.mockResolvedValue(null);
    expect(await linkProvider('google', signal)).toEqual({ kind: 'cancelled' });
    expect(api.linkSignIn).not.toHaveBeenCalled();
  });

  it('is silent when the screen went while the chooser was open', async () => {
    const gone = new AbortController();
    proof.requestGoogleLinkToken.mockImplementation(async () => {
      gone.abort();
      return 'google-id-token';
    });
    expect(await linkProvider('google', gone.signal)).toEqual({ kind: 'cancelled' });
    expect(api.linkSignIn).not.toHaveBeenCalled();
  });

  it("shows Google's own words for its own failure, and the server's for a refusal", async () => {
    proof.requestGoogleLinkToken.mockRejectedValueOnce(Object.assign(new Error('Google sign-in is not set up yet.'), { name: 'ProviderMessageError' }));
    expect(await linkProvider('google', signal)).toEqual({ kind: 'notice', title: null, body: 'Google sign-in is not set up yet.' });

    proof.requestGoogleLinkToken.mockResolvedValue('t');
    api.linkSignIn.mockRejectedValue(refusal(422, 'link_proof_invalid'));
    expect(await linkProvider('google', signal)).toMatchObject({ kind: 'notice', title: 'Google sign-in not confirmed' });
  });

  it('offers the move when the other account is empty', async () => {
    proof.requestGoogleLinkToken.mockResolvedValue('t');
    api.linkSignIn.mockRejectedValue(refusal(409, 'identity_taken', { provider: 'google', can_move: true, move_token: 'm'.repeat(43) }));
    expect(await linkProvider('google', signal)).toEqual({ kind: 'move', provider: 'google', moveToken: 'm'.repeat(43) });
  });
});

describe('Apple', () => {
  it('on iPhone, asks for a nonce, shows the sheet with it, then links with the token', async () => {
    api.fetchAppleNonce.mockResolvedValue({ nonce: 'n'.repeat(43) });
    proof.requestAppleLinkToken.mockResolvedValue({ idToken: 'apple-id-token', authorizationCode: 'apple-code' });
    api.linkSignIn.mockResolvedValue([{ provider: 'apple', email: null, linkedAt: null }]);

    expect(await linkProvider('apple', signal)).toMatchObject({ kind: 'linked', provider: 'apple' });
    expect(proof.requestAppleLinkToken).toHaveBeenCalledWith('n'.repeat(43));
    expect(api.linkSignIn).toHaveBeenCalledWith({ provider: 'apple', token: 'apple-id-token', authorizationCode: 'apple-code' }, signal);
  });

  it('on iPhone, passes a null code on when Apple sent none', async () => {
    api.fetchAppleNonce.mockResolvedValue({ nonce: 'n'.repeat(43) });
    proof.requestAppleLinkToken.mockResolvedValue({ idToken: 'apple-id-token', authorizationCode: null });
    api.linkSignIn.mockResolvedValue([{ provider: 'apple', email: null, linkedAt: null }]);

    await linkProvider('apple', signal);
    expect(api.linkSignIn).toHaveBeenCalledWith({ provider: 'apple', token: 'apple-id-token', authorizationCode: null }, signal);
  });

  it('on iPhone, is silent when the student closes the sheet', async () => {
    api.fetchAppleNonce.mockResolvedValue({ nonce: 'n'.repeat(43) });
    proof.requestAppleLinkToken.mockResolvedValue(null);
    expect(await linkProvider('apple', signal)).toEqual({ kind: 'cancelled' });
    expect(api.linkSignIn).not.toHaveBeenCalled();
  });

  it('on iPhone, sends nothing when the screen was left while the sheet was open, so the code is never spent', async () => {
    const leaving = new AbortController();
    api.fetchAppleNonce.mockResolvedValue({ nonce: 'n'.repeat(43) });
    proof.requestAppleLinkToken.mockImplementation(async () => {
      leaving.abort();
      return { idToken: 'apple-id-token', authorizationCode: 'apple-code' };
    });

    expect(await linkProvider('apple', leaving.signal)).toEqual({ kind: 'cancelled' });
    expect(api.linkSignIn).not.toHaveBeenCalled();
  });

  it('on iPhone, a refused link never puts the code or the token in the warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    api.fetchAppleNonce.mockResolvedValue({ nonce: 'n'.repeat(43) });
    proof.requestAppleLinkToken.mockResolvedValue({ idToken: 'apple-id-token', authorizationCode: 'apple-code' });
    api.linkSignIn.mockRejectedValue(refusal(422, 'link_proof_invalid'));

    await linkProvider('apple', signal);

    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).not.toContain('apple-code');
    expect(logged).not.toContain('apple-id-token');
  });

  it('on Android, never posts to the native link, so no authorization code is sent', async () => {
    platform.OS = 'android';
    web.linkAppleOnWeb.mockResolvedValue({ kind: 'redeemed', value: [{ provider: 'apple', email: null, linkedAt: null }] });

    await linkProvider('apple', signal);
    expect(api.linkSignIn).not.toHaveBeenCalled();
  });

  it("on Android, goes through Apple's page and never the sheet", async () => {
    platform.OS = 'android';
    web.linkAppleOnWeb.mockResolvedValue({ kind: 'redeemed', value: [{ provider: 'apple', email: null, linkedAt: null }] });

    expect(await linkProvider('apple', signal)).toMatchObject({ kind: 'linked', provider: 'apple' });
    expect(api.fetchAppleNonce).not.toHaveBeenCalled();
    expect(proof.requestAppleLinkToken).not.toHaveBeenCalled();
  });

  it('on Android, is silent when the student closes the page', async () => {
    platform.OS = 'android';
    web.linkAppleOnWeb.mockResolvedValue({ kind: 'silent' });
    expect(await linkProvider('apple', signal)).toEqual({ kind: 'cancelled' });
  });
});

describe('the move', () => {
  it('links from the answer to the confirm', async () => {
    api.moveSignIn.mockResolvedValue(googleLinks);
    expect(await confirmMove('google', 'm'.repeat(43), signal)).toEqual({ kind: 'linked', provider: 'google', links: googleLinks });
    expect(api.moveSignIn).toHaveBeenCalledWith('m'.repeat(43), signal);
  });

  it('says the account changed, or that it took too long, and never offers a second move', async () => {
    api.moveSignIn.mockRejectedValueOnce(refusal(409, 'identity_taken', { provider: 'google', can_move: true, move_token: 'm'.repeat(43) }));
    expect(await confirmMove('google', 'x', signal)).toMatchObject({ kind: 'notice', title: 'That account changed' });
    api.moveSignIn.mockRejectedValueOnce(refusal(422, 'move_expired'));
    expect(await confirmMove('google', 'x', signal)).toMatchObject({ kind: 'notice', title: 'That took too long' });
  });
});

describe('resuming an Apple link', () => {
  it('is nothing when none is waiting', async () => {
    web.finishWaitingAppleLink.mockResolvedValue(null);
    expect(await resumeAppleLink(signal)).toBeNull();
  });

  it('finishes the one that is', async () => {
    web.finishWaitingAppleLink.mockResolvedValue({ kind: 'redeemed', value: [{ provider: 'apple', email: null, linkedAt: null }] });
    expect(await resumeAppleLink(signal)).toMatchObject({ kind: 'linked', provider: 'apple' });
  });
});
