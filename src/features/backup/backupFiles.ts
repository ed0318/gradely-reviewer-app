import * as Crypto from 'expo-crypto';
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { readAccountSnapshot } from '@/features/account/accountSnapshot';
import {
  openWithAccountKey,
  parseEnvelope,
  parseEnvelopeHeader,
  readEnvelopeHeader,
  sealBackup,
  sealWithAccountKey,
  type BackupEnvelope,
  type BackupIdentity,
  type EnvelopeHeader,
  type FileKeyGrant,
} from './backupEnvelope';
import { BackupError, stopIfCancelled } from './backupErrors';
import type { BackupPayload } from './backupPayload';
import { serverNow } from '@/lib/serverClock';

/** Backups live beside the person's data, not in the cache the OS may clear. */
const BACKUP_FOLDER = 'backups';
export const BACKUP_EXTENSION = 'reviewer';
const PARTIAL_SUFFIX = '.partial';

export type BackupFile = {
  name: string;
  uri: string;
  size: number;
  /** Read from the file's header, so the list shows the real date, not the file's own. Null when unreadable. */
  createdAt: string | null;
  /** False when the file belongs to another account. */
  isMine: boolean;
};

/** A file just written: its header is ours, so its date is known. */
export type WrittenBackup = Omit<BackupFile, 'isMine' | 'createdAt'> & { createdAt: string };

function openBackupFolder(): Directory {
  const folder = new Directory(Paths.document, BACKUP_FOLDER);
  if (!folder.exists) folder.create({ intermediates: true });
  return folder;
}

/**
 * Where a backup brought down from Google Drive or iCloud Drive waits while it
 * is restored. Not the phone's backups: a restore from the cloud keeps no copy
 * on the phone, so the file is deleted once the restore is done or abandoned.
 */
const INCOMING_FOLDER = 'restoring';

function openIncomingFolder(): Directory {
  const folder = new Directory(Paths.cache, INCOMING_FOLDER);
  if (!folder.exists) folder.create({ intermediates: true });
  return folder;
}

/** Whether a file is one brought down only to be restored. */
export function isIncoming(uri: string): boolean {
  return uri.startsWith(openIncomingFolder().uri);
}

/** Deletes a file brought down to restore, or all of them when no uri is given. */
export function discardIncoming(uri?: string): void {
  try {
    if (uri) {
      if (isIncoming(uri)) deleteBackup(uri);
      return;
    }
    for (const entry of openIncomingFolder().list()) if (entry instanceof File) entry.delete();
  } catch (error) {
    console.warn('[reviewer] a downloaded backup was not cleared', error);
  }
}

/** Whether the backup file is still on the phone. */
export function isBackupOnPhone(uri: string): boolean {
  return new File(uri).exists;
}

export function deleteBackup(uri: string): void {
  const file = new File(uri);
  if (file.exists) file.delete();
}

/** `2026-12-07T10:05:09.000Z` as `2026-12-07-10-05-09`. */
function toFileStamp(createdAt: string): string {
  return createdAt.slice(0, 19).replace(/[:T]/g, '-');
}

const buildBackupName = (createdAt: string) => `gradely-reviewer-backup-${toFileStamp(createdAt)}.${BACKUP_EXTENSION}`;

/* ----------------------------------------------------------------- write */

/** The `.partial` files this run of the app is writing now. Any other one was cut short. */
const writingNow = new Set<string>();

function clearLeftoverPartials(folder: Directory): void {
  for (const entry of folder.list()) {
    if (!(entry instanceof File) || !entry.name.endsWith(PARTIAL_SUFFIX) || writingNow.has(entry.name)) continue;
    try {
      entry.delete();
    } catch {
      // The next backup tries again.
    }
  }
}

/**
 * Writes the envelope into a `.partial` file, which the list and the uploads
 * never see, and gives it its real name only once it is whole. A backup that
 * fails or is cancelled leaves nothing behind.
 */
function storeEnvelope(envelope: BackupEnvelope, signal?: AbortSignal): WrittenBackup {
  const folder = openBackupFolder();
  clearLeftoverPartials(folder);
  const partial = new File(folder, `gradely-reviewer-${serverNow()}.${BACKUP_EXTENSION}${PARTIAL_SUFFIX}`);
  writingNow.add(partial.name);
  try {
    partial.create({ overwrite: true });
    partial.write(JSON.stringify(envelope));
    stopIfCancelled(signal);
    const file = new File(folder, buildBackupName(envelope.createdAt));
    if (file.exists) file.delete();
    partial.rename(file.name);
    return { name: file.name, uri: file.uri, size: file.size ?? 0, createdAt: envelope.createdAt };
  } catch (error) {
    if (partial.exists) partial.delete();
    throw error;
  } finally {
    writingNow.delete(partial.name);
  }
}

export type WriteBackupOptions = {
  /** How far the seal and write have got, 0 to 1. Reaches 1 only once the file is in place. */
  onProgress?: (fraction: number) => void;
  /** Aborting stops it before the file takes its name, leaving the phone's backups as they were. */
  signal?: AbortSignal;
};

/** Seals the payload for the signed-in account and writes it into the phone's backups folder. */
export async function writeBackup(payload: BackupPayload, identity: BackupIdentity, options: WriteBackupOptions = {}): Promise<BackupFile> {
  stopIfCancelled(options.signal);
  const envelope = sealWithAccountKey(payload, identity, Crypto.getRandomBytes);
  options.onProgress?.(0.5);
  const stored = storeEnvelope(envelope, options.signal);
  options.onProgress?.(1);
  return { ...stored, isMine: true };
}

/**
 * Seals a hand-over backup for the owner, who is not the one signed in. `grant`
 * is the key for this one file, released by the owner's emailed code. The file is
 * the owner's like any other of theirs: only their account opens it.
 */
export function writeBackupForOwner(payload: BackupPayload, grant: FileKeyGrant): WrittenBackup {
  return storeEnvelope(sealBackup(payload, grant, Crypto.getRandomBytes));
}

/* ------------------------------------------------------------------ list */

/** Enough of the start of a file to hold the header, which is about 250 characters. */
const HEADER_BYTES = 1024;

/** The first bytes of a file as text, or the whole file when it cannot be opened in pieces (a picked file the system only lends). */
function readHeaderText(file: File): string {
  try {
    const handle = file.open(FileMode.ReadOnly);
    try {
      return new TextDecoder().decode(handle.readBytes(Math.min(HEADER_BYTES, handle.size ?? HEADER_BYTES)));
    } finally {
      handle.close();
    }
  } catch {
    return file.textSync();
  }
}

function describeFile(file: File, header: EnvelopeHeader | null, signedInAccountId: string | null): BackupFile {
  return {
    name: file.name,
    uri: file.uri,
    size: file.size ?? 0,
    createdAt: header?.createdAt ?? null,
    isMine: signedInAccountId !== null && header?.accountId === signedInAccountId,
  };
}

/**
 * The backups on this phone, newest first. Reads each header, which needs no
 * key, so another account's file (a shared phone, a hand-over) is shown as such
 * instead of failing only when someone taps Restore. An unreadable file is still
 * listed, so it can be deleted.
 */
export async function listBackups(): Promise<BackupFile[]> {
  const signedInAccountId = (await readAccountSnapshot())?.id ?? null;
  const entries = openBackupFolder()
    .list()
    .filter((entry): entry is File => entry instanceof File && entry.name.endsWith(`.${BACKUP_EXTENSION}`));
  return entries
    .map((file) => describeFile(file, readEnvelopeHeader(readHeaderText(file)), signedInAccountId))
    .sort((left, right) => (right.createdAt ?? '').localeCompare(left.createdAt ?? ''));
}

/* --------------------------------------------------------------- restore */

/** Opens a backup with the identity's key and hands back what is inside. Throws a `BackupError` the person can read. */
export function readBackup(uri: string, identity: BackupIdentity): BackupPayload {
  const file = new File(uri);
  if (!file.exists) throw new BackupError('gone');
  return openWithAccountKey(parseEnvelope(file.textSync()), identity);
}

/** A backup's text, for uploading it. */
export function readBackupText(uri: string): string {
  return new File(uri).textSync();
}

/* ------------------------------------------------------ share and import */

/** Hands the file to the share sheet so it can leave the phone. */
export async function shareBackup(uri: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new BackupError('cannot-share');
  await Sharing.shareAsync(uri, { mimeType: 'application/octet-stream', dialogTitle: 'Save the Gradely Reviewer backup', UTI: 'public.data' });
}

/** The name a backup brought in is kept under: its own when that is a plain backup name, else one made from its date. */
function toSafeName(name: string, header: EnvelopeHeader): string {
  return /^[\w.-]+$/.test(name) && name.endsWith(`.${BACKUP_EXTENSION}`) ? name : buildBackupName(header.createdAt);
}

/**
 * Writes a backup that came down from Google Drive into the phone's storage:
 * into the backups folder, or with `toRestore` into the folder for files that
 * are only being restored.
 */
export async function saveDownloadedBackup(name: string, contents: string, options: { toRestore?: boolean } = {}): Promise<BackupFile> {
  const header = parseEnvelopeHeader(contents);
  const destination = new File(options.toRestore ? openIncomingFolder() : openBackupFolder(), toSafeName(name, header));
  destination.create({ overwrite: true });
  destination.write(contents);
  return describeFile(destination, header, (await readAccountSnapshot())?.id ?? null);
}

/** Brings a backup in through a temporary file that another source writes: iCloud Drive copies the file out rather than handing over its text. */
export async function importThroughTemp(name: string, fill: (uri: string) => Promise<void>, options: { toRestore?: boolean } = {}): Promise<BackupFile> {
  const temporary = new File(Paths.cache, `incoming-${serverNow()}.${BACKUP_EXTENSION}`);
  if (temporary.exists) temporary.delete();
  try {
    await fill(temporary.uri);
    const header = parseEnvelopeHeader(readHeaderText(temporary));
    const destination = new File(options.toRestore ? openIncomingFolder() : openBackupFolder(), toSafeName(name, header));
    if (destination.exists) destination.delete();
    temporary.copy(destination);
    return describeFile(destination, header, (await readAccountSnapshot())?.id ?? null);
  } finally {
    if (temporary.exists) temporary.delete();
  }
}

/**
 * Asks for a backup from outside the app (Files, Drive, a message) and copies it
 * into the phone's backups: a picked file lives in a cache the OS may clear, and
 * copying it in is also how a backup from an old phone joins the list on a new
 * one. Null when the person backs out. A file that is not a backup is refused.
 * When a backup of the same name is already there, the picked one is copied into the restoring folder
 * (deleted once the restore is done) so the one on the phone stays.
 */
export async function importBackupFile(): Promise<BackupFile | null> {
  const picker = await import('expo-document-picker');
  const picked = await picker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  const asset = picked.canceled ? undefined : picked.assets?.[0];
  if (!asset) return null;

  const source = new File(asset.uri);
  try {
    const header = parseEnvelopeHeader(readHeaderText(source));
    const name = toSafeName(asset.name, header);
    const inBackups = new File(openBackupFolder(), name);
    // A backup already on the phone under that name is never replaced: the picked one waits in the restoring folder instead.
    const destination = inBackups.exists ? new File(openIncomingFolder(), name) : inBackups;
    if (destination.exists) destination.delete();
    source.copy(destination);
    return describeFile(destination, header, (await readAccountSnapshot())?.id ?? null);
  } finally {
    if (source.exists) source.delete();
  }
}
