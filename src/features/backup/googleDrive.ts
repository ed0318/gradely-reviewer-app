import {
  GoogleSignin,
  isCancelledResponse,
  isErrorWithCode,
  isNoSavedCredentialFoundResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { configureGoogle, isGoogleSignInConfigured } from '@/features/account/socialSignIn';
import type { CloudFile } from './cloudSyncRules';

/**
 * Google Drive, through the Google sign-in the app already has.
 *
 * `drive.file` only: Gradely Reviewer sees the files it made itself and nothing
 * else in the person's Drive. Connecting Drive is separate from how the person
 * signs in to Reviewer: someone who signed in with email and password, or with
 * Apple, connects a Google account here just for backups, and someone who signed
 * in with Google may pick a different one.
 *
 * The files are the same sealed ones the phone keeps, so what sits in Drive
 * opens for nobody without the person's Gradely Reviewer account.
 */

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FOLDER_NAME = 'Gradely Reviewer Backups';
const FOLDER_TYPE = 'application/vnd.google-apps.folder';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';

/** `offline`: try again later. `not-connected`: the person has to connect again. */
export class DriveError extends Error {
  constructor(
    readonly kind: 'offline' | 'not-connected' | 'failed',
    message: string,
  ) {
    super(message);
    this.name = 'DriveError';
  }
}

const CONNECT_AGAIN = 'Connect Google Drive again.';
const refusedMessage = (what: string) => `Google Drive would not ${what}. Try again.`;

function configureForDrive(): void {
  configureGoogle([DRIVE_SCOPE]);
}

/**
 * Asks the person to pick a Google account and allow Drive. Resolves to the
 * account's email, or null when they back out.
 */
export async function connectGoogleDrive(): Promise<string | null> {
  if (!isGoogleSignInConfigured) throw new DriveError('failed', 'Google Drive is not set up for this build.');
  configureForDrive();
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Signed out first so the account picker always shows: the account the person
    // signed in to Reviewer with is not necessarily their Drive.
    await GoogleSignin.signOut().catch(() => null);
    const response = await GoogleSignin.signIn();
    if (isCancelledResponse(response)) return null;
    if (!response.data.scopes.includes(DRIVE_SCOPE)) {
      const added = await GoogleSignin.addScopes({ scopes: [DRIVE_SCOPE] });
      if (!added || isCancelledResponse(added) || !added.data.scopes.includes(DRIVE_SCOPE)) {
        throw new DriveError('not-connected', 'Gradely Reviewer needs permission to save its backups in your Drive.');
      }
    }
    return response.data.user.email;
  } catch (error) {
    if (isErrorWithCode(error) && error.code === statusCodes.SIGN_IN_CANCELLED) return null;
    if (error instanceof DriveError) throw error;
    throw new DriveError('failed', 'Could not connect Google Drive. Try again.');
  }
}

/** Forgets the Google account on this phone. The files in Drive stay. */
export async function disconnectGoogleDrive(): Promise<void> {
  configureForDrive();
  await GoogleSignin.signOut().catch(() => null);
}

/**
 * An access token for `email`'s Drive, without asking the person anything.
 *
 * Refused when the phone is signed in to Google as anyone else (someone who
 * signed in to Reviewer with another Google account since), so a backup never
 * lands in the wrong person's Drive.
 */
async function readAccessToken(email: string): Promise<string> {
  configureForDrive();
  let user = GoogleSignin.getCurrentUser();
  if (!user) {
    try {
      const silent = await GoogleSignin.signInSilently();
      if (isNoSavedCredentialFoundResponse(silent)) throw new DriveError('not-connected', CONNECT_AGAIN);
      user = silent.data;
    } catch (error) {
      if (error instanceof DriveError) throw error;
      throw new DriveError('offline', 'Could not reach Google.');
    }
  }
  if (user.user.email.toLowerCase() !== email.toLowerCase() || !user.scopes.includes(DRIVE_SCOPE)) {
    throw new DriveError('not-connected', CONNECT_AGAIN);
  }
  try {
    return (await GoogleSignin.getTokens()).accessToken;
  } catch {
    throw new DriveError('offline', 'Could not reach Google.');
  }
}

/** One Drive session: a token, retried once if Google says it has run out. */
export type DriveSession = { call: (url: string, init?: RequestInit) => Promise<Response> };

/** How long one request may take before it counts as no connection. An upload carries a whole backup, so it gets longer. */
const REQUEST_TIMEOUT_MS = 30_000;
const UPLOAD_TIMEOUT_MS = 5 * 60_000;

export async function openDrive(email: string): Promise<DriveSession> {
  let token = await readAccessToken(email);
  const send = async (url: string, init: RequestInit = {}) => {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), init.method === 'PUT' ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS);
    try {
      return await fetch(url, {
        ...init,
        signal: abort.signal,
        headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${token}` },
      });
    } finally {
      clearTimeout(timer);
    }
  };
  return {
    call: async (url, init) => {
      let response: Response;
      try {
        response = await send(url, init);
        if (response.status === 401) {
          await GoogleSignin.clearCachedAccessToken(token).catch(() => null);
          token = await readAccessToken(email);
          response = await send(url, init);
        }
      } catch (error) {
        if (error instanceof DriveError) throw error;
        throw new DriveError('offline', 'Could not reach Google Drive.');
      }
      if (response.status === 401 || response.status === 403) {
        throw new DriveError('not-connected', 'Gradely Reviewer can no longer reach your Drive. Connect it again.');
      }
      return response;
    },
  };
}

async function readJson<T>(response: Response, what: string): Promise<T> {
  if (!response.ok) throw new DriveError('failed', refusedMessage(what));
  return (await response.json()) as T;
}

const encodeQuery = (query: string) => encodeURIComponent(query);

/**
 * The "Gradely Reviewer Backups" folder: the one remembered, if it is still
 * there, or one made before, or a new one.
 */
export async function ensureFolder(drive: DriveSession, knownFolderId: string | null): Promise<string> {
  if (knownFolderId) {
    const known = await drive.call(`${API}/files/${knownFolderId}?fields=id,trashed`);
    if (known.ok && !((await known.json()) as { trashed?: boolean }).trashed) return knownFolderId;
  }
  const found = await readJson<{ files: Array<{ id: string }> }>(
    await drive.call(`${API}/files?q=${encodeQuery(`name = '${FOLDER_NAME}' and mimeType = '${FOLDER_TYPE}' and trashed = false`)}&fields=files(id)&spaces=drive`),
    'find the backup folder',
  );
  if (found.files[0]) return found.files[0].id;
  const made = await readJson<{ id: string }>(
    await drive.call(`${API}/files?fields=id`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: FOLDER_NAME, mimeType: FOLDER_TYPE }),
    }),
    'make the backup folder',
  );
  return made.id;
}

/** Uploads one backup file into the folder. Resumable, which a backup with a photo needs. */
export async function uploadBackup(drive: DriveSession, folderId: string, name: string, contents: string): Promise<string> {
  const start = await drive.call(`${UPLOAD}/files?uploadType=resumable&fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/octet-stream' },
    body: JSON.stringify({ name, parents: [folderId], mimeType: 'application/octet-stream' }),
  });
  const location = start.ok ? (start.headers.get('Location') ?? start.headers.get('location')) : null;
  if (!location) throw new DriveError('failed', refusedMessage('start the upload'));
  const done = await readJson<{ id: string }>(
    await drive.call(location, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: contents }),
    'take the upload',
  );
  return done.id;
}

/** The backups in the folder, newest first. */
export async function listDriveBackups(drive: DriveSession, folderId: string): Promise<CloudFile[]> {
  const listed = await readJson<{ files: Array<{ id: string; name: string; createdTime: string; size?: string }> }>(
    await drive.call(
      `${API}/files?q=${encodeQuery(`'${folderId}' in parents and trashed = false`)}&orderBy=createdTime desc&pageSize=100&fields=files(id,name,createdTime,size)&spaces=drive`,
    ),
    'list your backups',
  );
  return listed.files.map((file) => ({ id: file.id, name: file.name, createdTime: file.createdTime, size: file.size ? Number(file.size) : undefined }));
}

export async function downloadDriveFile(drive: DriveSession, fileId: string): Promise<string> {
  const response = await drive.call(`${API}/files/${fileId}?alt=media`);
  if (!response.ok) throw new DriveError('failed', refusedMessage('send the backup'));
  return response.text();
}
