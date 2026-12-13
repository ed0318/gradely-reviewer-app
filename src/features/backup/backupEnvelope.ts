import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { decodeBase64, encodeBase64 } from '@/lib/base64';
import { BackupError } from './backupErrors';
import { isBackupPayload, type BackupPayload } from './backupPayload';
import { serverNow } from '@/lib/serverClock';

/**
 * The sealed backup file, as gradely-app seals one. Back up now and the
 * hand-over write the same file, so a hand-over backup restores on the owner's
 * next phone with nothing extra.
 *
 * The file key comes from the account key (held only on the server) and a salt
 * the phone picks, through HKDF with
 * `info = "gradely-reviewer-backup.v1:<accountId>"`, exactly as
 * reviewer-api's `HandoverService::deriveBackupFileKey` does. A phone signed in
 * as the account seals with the account key it fetched (`sealWithAccountKey`).
 * A hand-over has only a key for ONE file, which the server derives for the
 * owner (`sealBackup` with that grant). Either way the account key re-derives
 * the file key from the salt in the file to restore it. Nobody else can open it.
 *
 * The header is not encrypted (the account id must be readable before any key
 * exists) but it is the AEAD's associated data, so changing it breaks the tag.
 */

export const BACKUP_FORMAT = 'gradely-reviewer-backup';
export const BACKUP_VERSION = 1;
export const BACKUP_SALT_BYTES = 16;
const NONCE_BYTES = 24;
const KEY_BYTES = 32;

export type BackupEnvelope = {
  format: typeof BACKUP_FORMAT;
  version: number;
  accountId: string;
  createdAt: string;
  salt: string;
  nonce: string;
  ciphertext: string;
};

/** The key for one file, as the server returned it for the salt the phone sent. */
export type FileKeyGrant = { fileKey: Uint8Array; salt: Uint8Array; accountId: string };

/** The account's key and id, as a signed-in phone holds them. */
export type BackupIdentity = { accountId: string; key: Uint8Array };

/** The header, which is readable with no key: it says whose file this is and when it was made. */
export type EnvelopeHeader = Omit<BackupEnvelope, 'ciphertext'>;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

/** The same derivation as the server, for restoring with the account key later. */
export function deriveBackupFileKey(accountKey: Uint8Array, salt: Uint8Array, accountId: string): Uint8Array {
  return hkdf(sha256, accountKey, salt, textEncoder.encode(`${BACKUP_FORMAT}.v${BACKUP_VERSION}:${accountId}`), KEY_BYTES);
}

function buildAssociatedData(header: Pick<BackupEnvelope, 'format' | 'version' | 'accountId' | 'createdAt'>): Uint8Array {
  return textEncoder.encode(`${header.format}|${header.version}|${header.accountId}|${header.createdAt}`);
}

/** Seals `payload` (any JSON value) with the granted file key. `randomBytes` is the platform CSPRNG. */
export function sealBackup(
  payload: unknown,
  grant: FileKeyGrant,
  randomBytes: (byteCount: number) => Uint8Array,
  createdAt: string = new Date(serverNow()).toISOString(),
): BackupEnvelope {
  if (grant.fileKey.length !== KEY_BYTES || grant.salt.length !== BACKUP_SALT_BYTES) {
    throw new BackupError('key-invalid');
  }
  const header = { format: BACKUP_FORMAT, version: BACKUP_VERSION, accountId: grant.accountId, createdAt } as const;
  const nonce = randomBytes(NONCE_BYTES);
  const ciphertext = xchacha20poly1305(grant.fileKey, nonce, buildAssociatedData(header)).encrypt(textEncoder.encode(JSON.stringify(payload)));
  return { ...header, salt: encodeBase64(grant.salt), nonce: encodeBase64(nonce), ciphertext: encodeBase64(ciphertext) };
}

/** Opens a sealed backup with its file key. Throws if the key is wrong or the file was changed. */
export function openBackup(envelope: BackupEnvelope, fileKey: Uint8Array): unknown {
  const plaintext = xchacha20poly1305(fileKey, decodeBase64(envelope.nonce), buildAssociatedData(envelope)).decrypt(decodeBase64(envelope.ciphertext));
  return JSON.parse(textDecoder.decode(plaintext));
}

/** Seals for the signed-in account: a fresh salt per file, then the file key from the account key. */
export function sealWithAccountKey(
  payload: BackupPayload,
  identity: BackupIdentity,
  randomBytes: (byteCount: number) => Uint8Array,
  createdAt: string = new Date(serverNow()).toISOString(),
): BackupEnvelope {
  const salt = randomBytes(BACKUP_SALT_BYTES);
  const fileKey = deriveBackupFileKey(identity.key, salt, identity.accountId);
  return sealBackup(payload, { fileKey, salt, accountId: identity.accountId }, randomBytes, createdAt);
}

function isHeader(value: unknown): value is EnvelopeHeader {
  if (typeof value !== 'object' || value === null) return false;
  const header = value as Record<string, unknown>;
  return (
    typeof header.version === 'number' &&
    typeof header.accountId === 'string' &&
    typeof header.createdAt === 'string' &&
    typeof header.salt === 'string' &&
    typeof header.nonce === 'string'
  );
}

/** Checks the format and version of something parsed from a file, and that it has every field a backup has. */
function checkEnvelope(parsed: unknown): BackupEnvelope {
  if (typeof parsed !== 'object' || parsed === null || (parsed as { format?: unknown }).format !== BACKUP_FORMAT) throw new BackupError('not-a-backup');
  const version = (parsed as { version?: unknown }).version;
  if (typeof version === 'number' && version > BACKUP_VERSION) throw new BackupError('newer-format');
  if (typeof version === 'number' && version < BACKUP_VERSION) throw new BackupError('older-format');
  if (!isHeader(parsed) || typeof (parsed as { ciphertext?: unknown }).ciphertext !== 'string') throw new BackupError('damaged');
  return parsed as BackupEnvelope;
}

/** A whole file's text as an envelope. Our file that stops part way is "incomplete"; anything else that will not parse is "not a backup". */
export function parseEnvelope(text: string): BackupEnvelope {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BackupError(text.includes(`"format":"${BACKUP_FORMAT}"`) ? 'incomplete' : 'not-a-backup');
  }
  return checkEnvelope(parsed);
}

const CIPHERTEXT_OPENS = ',"ciphertext":"';

/**
 * The header from the start of a file, without reading the rest: sealing writes
 * the header's fields first and the ciphertext last, so a list of backups need
 * not read megabytes per file. Text laid out any other way is read whole.
 * Throws the `BackupError` that says why a file is not a backup we can use.
 */
export function parseEnvelopeHeader(text: string): EnvelopeHeader {
  const at = text.indexOf(CIPHERTEXT_OPENS);
  let envelope: BackupEnvelope;
  if (text.startsWith('{') && at > 0) {
    try {
      envelope = checkEnvelope({ ...JSON.parse(`${text.slice(0, at)}}`), ciphertext: '' });
    } catch (error) {
      if (error instanceof BackupError) throw error;
      throw new BackupError('not-a-backup');
    }
  } else {
    envelope = parseEnvelope(text);
  }
  return { format: envelope.format, version: envelope.version, accountId: envelope.accountId, createdAt: envelope.createdAt, salt: envelope.salt, nonce: envelope.nonce };
}

/** `parseEnvelopeHeader`, with null for a file that is not usable. The list still shows such a file, so it can be deleted. */
export function readEnvelopeHeader(text: string): EnvelopeHeader | null {
  try {
    return parseEnvelopeHeader(text);
  } catch {
    return null;
  }
}

/**
 * Opens a file with the account key. Refuses another account's file by its
 * header before any work, then lets the AEAD tag decide: a wrong key or a
 * changed byte anywhere fails it.
 */
export function openWithAccountKey(envelope: BackupEnvelope, identity: BackupIdentity): BackupPayload {
  if (envelope.accountId !== identity.accountId) throw new BackupError('wrong-account');
  let opened: unknown;
  try {
    opened = openBackup(envelope, deriveBackupFileKey(identity.key, decodeBase64(envelope.salt), envelope.accountId));
  } catch {
    throw new BackupError('cannot-open');
  }
  if (!isBackupPayload(opened)) throw new BackupError('damaged');
  return opened;
}
