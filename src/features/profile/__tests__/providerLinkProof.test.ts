import { beforeEach, describe, expect, it, vi } from 'vitest';

const apple = vi.hoisted(() => ({ signInAsync: vi.fn() }));
vi.mock('expo-apple-authentication', () => ({ signInAsync: apple.signInAsync, AppleAuthenticationScope: { EMAIL: 1, FULL_NAME: 0 } }));

const social = vi.hoisted(() => ({ calls: [] as string[], configured: true, token: 'google-id-token' as string | null }));
vi.mock('@/features/account/socialSignIn', () => ({
  ProviderMessageError: class ProviderMessageError extends Error {},
  get isGoogleSignInConfigured() {
    return social.configured;
  },
  endGoogleSession: async () => {
    social.calls.push('end session');
  },
  requestGoogleIdToken: async () => {
    social.calls.push('ask Google');
    return social.token;
  },
}));

const { requestAppleLinkToken, requestGoogleLinkToken } = await import('../providerLinkProof');

beforeEach(() => {
  vi.clearAllMocks();
  social.calls = [];
  social.configured = true;
  social.token = 'google-id-token';
});

describe('requestGoogleLinkToken', () => {
  it("ends Google's last session first, so the chooser shows, then asks", async () => {
    expect(await requestGoogleLinkToken()).toBe('google-id-token');
    expect(social.calls).toEqual(['end session', 'ask Google']);
  });

  it('gives null when the student backs out', async () => {
    social.token = null;
    expect(await requestGoogleLinkToken()).toBeNull();
  });

  it('says so, and asks nothing, when Google sign-in is not set up in this build', async () => {
    social.configured = false;
    await expect(requestGoogleLinkToken()).rejects.toThrow('Google sign-in is not set up yet.');
    expect(social.calls).toEqual([]);
  });
});

describe('requestAppleLinkToken', () => {
  it("shows Apple's sheet with the server's nonce and asks for the email only", async () => {
    apple.signInAsync.mockResolvedValue({ identityToken: 'apple-id-token', authorizationCode: 'apple-code' });
    expect(await requestAppleLinkToken('n'.repeat(43))).toEqual({ idToken: 'apple-id-token', authorizationCode: 'apple-code' });
    expect(apple.signInAsync).toHaveBeenCalledWith({ nonce: 'n'.repeat(43), requestedScopes: [1] });
  });

  it('gives a null code when Apple sent none', async () => {
    apple.signInAsync.mockResolvedValue({ identityToken: 'apple-id-token' });
    expect(await requestAppleLinkToken('n')).toEqual({ idToken: 'apple-id-token', authorizationCode: null });
    apple.signInAsync.mockResolvedValue({ identityToken: 'apple-id-token', authorizationCode: null });
    expect(await requestAppleLinkToken('n')).toEqual({ idToken: 'apple-id-token', authorizationCode: null });
  });

  it('gives null when the student closes the sheet, and passes any other failure on', async () => {
    apple.signInAsync.mockRejectedValueOnce(Object.assign(new Error('cancelled'), { code: 'ERR_REQUEST_CANCELED' }));
    expect(await requestAppleLinkToken('n')).toBeNull();
    apple.signInAsync.mockRejectedValueOnce(Object.assign(new Error('failed'), { code: 'ERR_REQUEST_FAILED' }));
    await expect(requestAppleLinkToken('n')).rejects.toThrow('failed');
  });

  it('refuses a credential with no token', async () => {
    apple.signInAsync.mockResolvedValue({ identityToken: null });
    await expect(requestAppleLinkToken('n')).rejects.toThrow('did not return a token');
  });
});
