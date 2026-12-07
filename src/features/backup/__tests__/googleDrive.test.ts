import { beforeEach, describe, expect, it, vi } from 'vitest';

const google = vi.hoisted(() => ({
  hasPlayServices: vi.fn(async () => true),
  signOut: vi.fn(async () => null),
  signIn: vi.fn(),
  addScopes: vi.fn(),
  signInSilently: vi.fn(),
  getCurrentUser: vi.fn(),
  getTokens: vi.fn(async () => ({ accessToken: 'token-1', idToken: '' })),
  clearCachedAccessToken: vi.fn(async () => null),
  calls: [] as string[],
}));
const CANCELLED = vi.hoisted(() => ({ type: 'cancelled', data: null }));

vi.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: google,
  isCancelledResponse: (response: { type?: string }) => response?.type === 'cancelled',
  isNoSavedCredentialFoundResponse: (response: { type?: string }) => response?.type === 'noSavedCredentialFound',
  isErrorWithCode: (error: unknown) => typeof error === 'object' && error !== null && 'code' in error,
  statusCodes: { SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED' },
}));
const socialSignIn = vi.hoisted(() => ({ isGoogleSignInConfigured: true, configureGoogle: vi.fn() }));
vi.mock('@/features/account/socialSignIn', () => socialSignIn);

const { DRIVE_SCOPE, connectGoogleDrive, disconnectGoogleDrive, ensureFolder, listDriveBackups, openDrive, uploadBackup, downloadDriveFile } = await import('../googleDrive');

const signedInUser = (email: string, scopes: string[] = [DRIVE_SCOPE]) => ({ scopes, user: { email }, idToken: 'id' });
const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
  for (const mock of Object.values(google)) if (typeof mock === 'function' && 'mockClear' in mock) mock.mockClear();
  google.getCurrentUser.mockReset().mockReturnValue(signedInUser('ana@gmail.com'));
  google.signIn.mockReset();
  google.addScopes.mockReset();
  google.signInSilently.mockReset();
  socialSignIn.configureGoogle.mockClear();
  socialSignIn.isGoogleSignInConfigured = true;
});

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers });

describe('connecting Google Drive (D20)', () => {
  it('signs Google out first so the picker shows, and asks for drive.file only', async () => {
    google.signOut.mockImplementation(async () => {
      google.calls.push('signOut');
      return null;
    });
    google.signIn.mockImplementation(async () => {
      google.calls.push('signIn');
      return { type: 'success', data: signedInUser('b@gmail.com') };
    });
    google.calls.length = 0;
    expect(await connectGoogleDrive()).toBe('b@gmail.com');
    expect(google.calls).toEqual(['signOut', 'signIn']);
    expect(socialSignIn.configureGoogle).toHaveBeenCalledWith(['https://www.googleapis.com/auth/drive.file']);
    expect(google.addScopes).not.toHaveBeenCalled();
  });

  it('asks for the scope when sign-in did not grant it, and refuses when it is denied (AC34)', async () => {
    google.signIn.mockResolvedValue({ type: 'success', data: signedInUser('b@gmail.com', ['email']) });
    google.addScopes.mockResolvedValue({ type: 'success', data: signedInUser('b@gmail.com') });
    expect(await connectGoogleDrive()).toBe('b@gmail.com');
    expect(google.addScopes).toHaveBeenCalledWith({ scopes: [DRIVE_SCOPE] });

    google.addScopes.mockResolvedValue(CANCELLED);
    await expect(connectGoogleDrive()).rejects.toMatchObject({ kind: 'not-connected', message: 'Gradely Reviewer needs permission to save its backups in your Drive.' });
    google.addScopes.mockResolvedValue({ type: 'success', data: signedInUser('b@gmail.com', ['email']) });
    await expect(connectGoogleDrive()).rejects.toMatchObject({ kind: 'not-connected' });
  });

  it('changes nothing and shows no error when the person backs out of the picker (AC34)', async () => {
    google.signIn.mockResolvedValue(CANCELLED);
    expect(await connectGoogleDrive()).toBeNull();
    google.signIn.mockRejectedValue({ code: 'SIGN_IN_CANCELLED' });
    expect(await connectGoogleDrive()).toBeNull();
  });

  it('says so when the build has no Google client id (AC21), and when Google fails', async () => {
    socialSignIn.isGoogleSignInConfigured = false;
    await expect(connectGoogleDrive()).rejects.toMatchObject({ kind: 'failed', message: 'Google Drive is not set up for this build.' });
    socialSignIn.isGoogleSignInConfigured = true;
    google.signIn.mockRejectedValue(new Error('network'));
    await expect(connectGoogleDrive()).rejects.toMatchObject({ kind: 'failed', message: 'Could not connect Google Drive. Try again.' });
  });

  it('configures Google for Drive on disconnect too, then signs out', async () => {
    await disconnectGoogleDrive();
    expect(socialSignIn.configureGoogle).toHaveBeenCalledWith([DRIVE_SCOPE]);
    expect(google.signOut).toHaveBeenCalled();
  });
});

describe('opening a Drive session', () => {
  it('uses the current Google user’s token for the linked account', async () => {
    fetchMock.mockResolvedValue(json({ ok: true }));
    const session = await openDrive('Ana@Gmail.com');
    await session.call('https://example.test/files');
    expect(fetchMock.mock.calls[0][1]?.headers).toMatchObject({ Authorization: 'Bearer token-1' });
  });

  it('refuses when the phone is signed in to Google as someone else, so nothing lands in their Drive (AC33)', async () => {
    google.getCurrentUser.mockReturnValue(signedInUser('someone-else@gmail.com'));
    await expect(openDrive('ana@gmail.com')).rejects.toMatchObject({ kind: 'not-connected', message: 'Connect Google Drive again.' });
    expect(google.getTokens).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses when the Drive permission is missing', async () => {
    google.getCurrentUser.mockReturnValue(signedInUser('ana@gmail.com', ['email']));
    await expect(openDrive('ana@gmail.com')).rejects.toMatchObject({ kind: 'not-connected' });
  });

  it('signs in silently when Google has no current user, and says to connect again when it has nothing saved', async () => {
    google.getCurrentUser.mockReturnValue(null);
    google.signInSilently.mockResolvedValue({ type: 'success', data: signedInUser('ana@gmail.com') });
    await expect(openDrive('ana@gmail.com')).resolves.toBeDefined();
    google.signInSilently.mockResolvedValue({ type: 'noSavedCredentialFound', data: null });
    await expect(openDrive('ana@gmail.com')).rejects.toMatchObject({ kind: 'not-connected' });
    google.signInSilently.mockRejectedValue(new Error('offline'));
    await expect(openDrive('ana@gmail.com')).rejects.toMatchObject({ kind: 'offline', message: 'Could not reach Google.' });
  });

  it('retries once with a fresh token on a 401, and treats a second refusal as not connected', async () => {
    google.getTokens.mockResolvedValueOnce({ accessToken: 'token-1', idToken: '' }).mockResolvedValueOnce({ accessToken: 'token-2', idToken: '' });
    fetchMock.mockResolvedValueOnce(new Response('', { status: 401 })).mockResolvedValueOnce(json({ ok: true }));
    const session = await openDrive('ana@gmail.com');
    expect((await session.call('https://example.test/files')).status).toBe(200);
    expect(google.clearCachedAccessToken).toHaveBeenCalledWith('token-1');
    expect(fetchMock.mock.calls[1][1]?.headers).toMatchObject({ Authorization: 'Bearer token-2' });

    fetchMock.mockReset().mockResolvedValue(new Response('', { status: 401 }));
    await expect(session.call('https://example.test/files')).rejects.toMatchObject({ kind: 'not-connected', message: 'Gradely Reviewer can no longer reach your Drive. Connect it again.' });
    fetchMock.mockReset().mockResolvedValue(new Response('', { status: 403 }));
    await expect(session.call('https://example.test/files')).rejects.toMatchObject({ kind: 'not-connected' });
  });

  it('reports a network failure as offline', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    const session = await openDrive('ana@gmail.com');
    await expect(session.call('https://example.test/files')).rejects.toMatchObject({ kind: 'offline', message: 'Could not reach Google Drive.' });
  });
});

describe('the Gradely Reviewer Backups folder and its files', () => {
  const session = async () => openDrive('ana@gmail.com');

  it('uses the remembered folder while it is still there', async () => {
    fetchMock.mockResolvedValue(json({ id: 'folder-1', trashed: false }));
    expect(await ensureFolder(await session(), 'folder-1')).toBe('folder-1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('finds a folder made before, else makes one, named Gradely Reviewer Backups', async () => {
    fetchMock.mockResolvedValueOnce(json({ id: 'folder-1', trashed: true })).mockResolvedValueOnce(json({ files: [{ id: 'found' }] }));
    expect(await ensureFolder(await session(), 'folder-1')).toBe('found');
    expect(decodeURIComponent(fetchMock.mock.calls[1][0])).toContain("name = 'Gradely Reviewer Backups'");

    fetchMock.mockReset().mockResolvedValueOnce(json({ files: [] })).mockResolvedValueOnce(json({ id: 'made' }));
    expect(await ensureFolder(await session(), null)).toBe('made');
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({ name: 'Gradely Reviewer Backups', mimeType: 'application/vnd.google-apps.folder' });
  });

  it('uploads in two steps, into the folder, and returns the Drive file id', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response('', { status: 200, headers: { Location: 'https://upload.test/session-1' } }))
      .mockResolvedValueOnce(json({ id: 'drive-file-1' }));
    expect(await uploadBackup(await session(), 'folder-1', 'a.reviewer', 'SEALED')).toBe('drive-file-1');
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({ name: 'a.reviewer', parents: ['folder-1'] });
    expect(fetchMock.mock.calls[1]).toEqual(['https://upload.test/session-1', expect.objectContaining({ method: 'PUT', body: 'SEALED' })]);
  });

  it('words a refusal without a status code, with a next step', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 500 }));
    await expect(uploadBackup(await session(), 'folder-1', 'a.reviewer', 'x')).rejects.toMatchObject({ kind: 'failed', message: 'Google Drive would not start the upload. Try again.' });
    await expect(listDriveBackups(await session(), 'folder-1')).rejects.toMatchObject({ message: 'Google Drive would not list your backups. Try again.' });
    await expect(downloadDriveFile(await session(), 'id')).rejects.toMatchObject({ message: 'Google Drive would not send the backup. Try again.' });
  });

  it('lists the backups newest first and downloads one as text', async () => {
    fetchMock.mockResolvedValueOnce(json({ files: [{ id: '1', name: 'a.reviewer', createdTime: '2026-12-07T00:00:00Z', size: '812' }] }));
    expect(await listDriveBackups(await session(), 'folder-1')).toEqual([{ id: '1', name: 'a.reviewer', createdTime: '2026-12-07T00:00:00Z', size: 812 }]);
    expect(decodeURIComponent(fetchMock.mock.calls[0][0])).toContain('orderBy=createdTime desc');
    fetchMock.mockResolvedValueOnce(new Response('SEALED TEXT'));
    expect(await downloadDriveFile(await session(), '1')).toBe('SEALED TEXT');
  });
});
