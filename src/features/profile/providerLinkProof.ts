import * as AppleAuthentication from 'expo-apple-authentication';
import { ProviderMessageError, endGoogleSession, isGoogleSignInConfigured, requestGoogleIdToken } from '@/features/account/socialSignIn';

/**
 * The two proofs a link needs from the provider, on the open session. Each returns an ID token for reviewer-api to
 * verify, or null when the student backed out. Neither sends anything to the server.
 */

/**
 * A fresh Google ID token. Google's SDK keeps the last account it used, so it is signed out first: linking is a
 * choice of which Google account, and a silent reuse of the last one is not. This also ends the Google Drive session
 * the Backup screen holds (the SDK has one), so Backup asks to connect again afterwards.
 */
export async function requestGoogleLinkToken(): Promise<string | null> {
  if (!isGoogleSignInConfigured) throw new ProviderMessageError('Google sign-in is not set up yet.');
  await endGoogleSession();
  return requestGoogleIdToken();
}

export type AppleLinkProof = { idToken: string; authorizationCode: string | null };

/**
 * Apple's sheet on iPhone, with the server's nonce for this attempt: the token that comes back carries it. The
 * one-time authorization code comes with it (null when Apple sent none), as in the iPhone sign-in.
 */
export async function requestAppleLinkToken(nonce: string): Promise<AppleLinkProof | null> {
  try {
    const credential = await AppleAuthentication.signInAsync({
      nonce,
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
    });
    if (!credential.identityToken) throw new ProviderMessageError('That sign-in did not return a token.');
    return { idToken: credential.identityToken, authorizationCode: credential.authorizationCode ?? null };
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && (error as { code: unknown }).code === 'ERR_REQUEST_CANCELED') return null;
    throw error;
  }
}
