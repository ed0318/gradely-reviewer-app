import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toAccountUser, type UserPayload } from '../auth';
import { toUserPayload } from '../mock/mockUserPayload';
import { createSeedState } from '../mock/mockState';

/**
 * reviewer-adults-only, "API contract", field for field: the account payload the server sends (held to the same list and
 * order by reviewer-api's `OldBuildAgeKeysTest::USER_KEYS`) and the bodies this build sends for an account. `is_under_13`
 * is a constant for old builds (D1): here nothing may read it, whatever it says.
 */

vi.mock('expo-secure-store', () => ({ getItemAsync: async () => null, setItemAsync: async () => undefined, deleteItemAsync: async () => undefined }));

const SERVER_PAYLOAD = {
  id: '01a28eb1-6fbe-7a8b-8f82-53e4e6f00986',
  public_id: 'aB3xK9q',
  email: 'nina@example.com',
  first_name: 'Niña',
  last_name: 'Peñaflor',
  is_email_verified: true,
  has_password: true,
  has_google: false,
  has_apple: false,
  balance_units: 40,
  sendable_units: 0,
  place: null,
  is_under_13: false,
  education_level: 'college',
  education_level_other: null,
  level_change_points: 50,
} satisfies UserPayload & { is_under_13: boolean };

const ACCOUNT_USER = {
  id: '01a28eb1-6fbe-7a8b-8f82-53e4e6f00986',
  publicId: 'aB3xK9q',
  email: 'nina@example.com',
  firstName: 'Niña',
  lastName: 'Peñaflor',
  isEmailVerified: true,
  hasPassword: true,
  hasGoogle: false,
  hasApple: false,
  balanceUnits: 40,
  sendableUnits: 0,
  place: null,
  educationLevel: 'college',
  educationLevelOther: null,
  levelChangePoints: 50,
};

describe('the account payload', () => {
  it('maps every key but is_under_13, and gives the app no age', () => {
    expect(toAccountUser(SERVER_PAYLOAD)).toStrictEqual(ACCOUNT_USER);
  });

  it('is the same account whether is_under_13 is false, true or gone (the server may drop it later)', () => {
    const { is_under_13: _dropped, ...withoutKey } = SERVER_PAYLOAD;
    expect(toAccountUser({ ...SERVER_PAYLOAD, is_under_13: true } as UserPayload)).toStrictEqual(ACCOUNT_USER);
    expect(toAccountUser(withoutKey)).toStrictEqual(ACCOUNT_USER);
  });

  it('the dummy server sends exactly the real server\'s keys, in order, with is_under_13 false for everyone', () => {
    const users = createSeedState().users;
    expect(users.length).toBeGreaterThan(0);
    for (const user of users) {
      expect(Object.keys(toUserPayload(user))).toEqual(Object.keys(SERVER_PAYLOAD));
      expect(toUserPayload(user).is_under_13).toBe(false);
    }
  });
});

describe('the bodies sent for an account', () => {
  let bodies: Array<[string, unknown]>;

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('EXPO_PUBLIC_API_URL', 'http://api.test/v1');
    bodies = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit) => {
        bodies.push([url.replace('http://api.test/v1', ''), JSON.parse(String(init.body))]);
        return new Response(JSON.stringify({ success: true, message: 'OK.', result: { token: 'jwt', token_type: 'bearer', expires_in: 3600, user: SERVER_PAYLOAD } }), { status: 200 });
      }),
    );
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('are the contract\'s keys only, even when a caller still passes an age', async () => {
    const auth = await import('../auth');
    const oldAge = { declaredAge: { birthYear: 2015, birthMonth: 11, isGuardianAgreed: true }, birth_year: 2015, ageConfirmed: true };

    await auth.register({ email: 'nina@example.com', password: 'Reviewer123', ...oldAge });
    await (auth.signInWithGoogle as (...args: unknown[]) => Promise<unknown>)('google-token', oldAge.declaredAge);
    await auth.signInWithApple({ idToken: 'apple-token', firstName: 'Niña', lastName: 'Peñaflor', authorizationCode: 'code', ...oldAge });
    await auth.redeemAppleWebHandoff({ state: 's', handoff: 'h', codeVerifier: 'v', ...oldAge });

    expect(bodies).toStrictEqual([
      ['/auth/register', { email: 'nina@example.com', password: 'Reviewer123' }],
      ['/auth/social/google', { id_token: 'google-token' }],
      ['/auth/social/apple', { id_token: 'apple-token', first_name: 'Niña', last_name: 'Peñaflor', authorization_code: 'code' }],
      ['/auth/social/apple/web/complete', { state: 's', handoff: 'h', code_verifier: 'v' }],
    ]);
  });
});
