import { Platform } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { GoogleSignin, isCancelledResponse, isErrorWithCode, isSuccessResponse, statusCodes } from '@react-native-google-signin/google-signin';
import { isApiConfigured } from '@/api/config';

/**
 * The native Google and Apple sign-in sheets. Each returns the provider's ID
 * token for reviewer-api to verify, or null when the person backed out. The
 * client ids are public identifiers; the server checks each token's audience.
 */
const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

/**
 * No web client id, no Google button: the server could not verify the token. An iPhone build without the iOS client id
 * still shows the button and says so on tap, as gradely-app does.
 */
export const isGoogleSignInConfigured = !!GOOGLE_WEB_CLIENT_ID;

/** A sentence for the person, already in plain words: shown as it is. */
export class ProviderMessageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProviderMessageError';
  }
}

const NO_TOKEN_MESSAGE = 'That sign-in did not return a token.';

/**
 * `configure` is global to the Google SDK, and two flows use it: signing in to
 * Reviewer (no extra scope) and connecting Google Drive for backups (the
 * `drive.file` scope). Each flow calls this with its own scopes right before it
 * asks Google for anything, so one never inherits the other's.
 */
export function configureGoogle(scopes: string[] = []): void {
  GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID, iosClientId: GOOGLE_IOS_CLIENT_ID, scopes });
}

export async function requestGoogleIdToken(): Promise<string | null> {
  // The native iOS sign-in needs its own client id on top of the web one, and Google says nothing useful without it.
  if (Platform.OS === 'ios' && !GOOGLE_IOS_CLIENT_ID) throw new ProviderMessageError('Google sign-in is not set up on iPhone yet.');
  configureGoogle();
  try {
    if (Platform.OS === 'android') await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (isCancelledResponse(response) || !isSuccessResponse(response)) return null;
    if (!response.data.idToken) throw new ProviderMessageError(NO_TOKEN_MESSAGE);
    return response.data.idToken;
  } catch (error) {
    if (isErrorWithCode(error) && error.code === statusCodes.SIGN_IN_CANCELLED) return null;
    throw error;
  }
}

/** Google keeps its own session; ending it lets the next person pick a different account. */
export async function endGoogleSession(): Promise<void> {
  if (!isGoogleSignInConfigured) return;
  try {
    configureGoogle();
    await GoogleSignin.signOut();
  } catch (error) {
    console.warn('[reviewer] Google sign-out failed', error);
  }
}

/**
 * Whether this phone can offer Apple at all. iPhone: where the OS supports it. Android: always, through Apple's own
 * page in the browser, so it needs only the account server.
 */
export async function isAppleSignInAvailable(): Promise<boolean> {
  if (Platform.OS === 'android') return isApiConfigured;
  if (Platform.OS !== 'ios') return false;
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

export type AppleCredential = {
  idToken: string;
  firstName: string | null;
  lastName: string | null;
  /** The one-time code the server trades for the token it revokes when the account is deleted. */
  authorizationCode: string | null;
};

/** What Google or Apple handed back, kept until the server has taken it (so a missing age confirmation costs no second sheet). */
export type PendingNativeSignIn = { provider: 'google'; idToken: string } | { provider: 'apple'; credential: AppleCredential };

export async function requestAppleCredential(): Promise<AppleCredential | null> {
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
    });
    if (!credential.identityToken) throw new ProviderMessageError(NO_TOKEN_MESSAGE);
    // Apple gives the name only the first time; the server keeps it then.
    return {
      idToken: credential.identityToken,
      firstName: credential.fullName?.givenName ?? null,
      lastName: credential.fullName?.familyName ?? null,
      authorizationCode: credential.authorizationCode ?? null,
    };
  } catch (error) {
    if (codeOf(error) === 'ERR_REQUEST_CANCELED') return null;
    throw error;
  }
}

function codeOf(error: unknown): string | null {
  return typeof error === 'object' && error !== null && 'code' in error ? String((error as { code: unknown }).code) : null;
}

/**
 * Apple's own failures. Its codes say little ("unknown" is what a build without the Sign in with Apple capability
 * gets), so the message names the likely cause for whoever set the build up.
 */
function appleErrorMessage(error: unknown): string | null {
  switch (codeOf(error)) {
    case 'ERR_REQUEST_UNKNOWN':
    case 'ERR_REQUEST_FAILED':
      return 'Apple sign-in did not finish. Check that this iPhone is signed in to an Apple Account and try again.';
    case 'ERR_REQUEST_NOT_HANDLED':
    case 'ERR_INVALID_RESPONSE':
      return 'Apple sign-in is not set up correctly for this build.';
    default:
      return null;
  }
}

/** The native Google SDK's own failures, in words a person can act on. */
function googleErrorMessage(error: unknown): string | null {
  if (!isErrorWithCode(error)) return null;
  switch (error.code) {
    case statusCodes.IN_PROGRESS:
      return 'A Google sign-in is already open. Finish it, or close it and try again.';
    case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
      return 'Google Play services is missing or out of date on this phone.';
    case 'DEVELOPER_ERROR':
    case '10':
      return 'Google sign-in is not set up correctly for this build. The app’s client ID or signing key is not registered with Google.';
    case 'NETWORK_ERROR':
    case '7':
      return 'Could not reach Google. Check your connection and try again.';
    default:
      return null;
  }
}

/** Plain words for a Google or Apple sheet failing, or null when the error is not one of theirs. */
export function providerErrorMessage(error: unknown): string | null {
  if (error instanceof ProviderMessageError) return error.message;
  return googleErrorMessage(error) ?? appleErrorMessage(error);
}
