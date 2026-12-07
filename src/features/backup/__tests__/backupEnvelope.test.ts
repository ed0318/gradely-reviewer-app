import { describe, expect, it } from 'vitest';
import { decodeBase64, encodeBase64 } from '@/lib/base64';
import { BACKUP_FORMAT, deriveBackupFileKey, openBackup, openWithAccountKey, parseEnvelope, parseEnvelopeHeader, readEnvelopeHeader, sealBackup, sealWithAccountKey } from '../backupEnvelope';
import { BackupError } from '../backupErrors';
import type { BackupPayload } from '../backupPayload';

const ACCOUNT_KEY = new Uint8Array(32).fill(7);
const SALT = new Uint8Array(16).fill(2);
const OWNER_ID = '0b0f5d6e-1111-4222-8333-944455556666';

/** A counter, so every "random" byte in a test is known. */
function predictableBytes(byteCount: number): Uint8Array {
  return Uint8Array.from({ length: byteCount }, (_, index) => index);
}

describe('backup envelope', () => {
  it('derives the same file key as reviewer-api (hash_hkdf vector)', () => {
    // php: base64_encode(hash_hkdf('sha256', str_repeat("\x07",32), 32, 'gradely-reviewer-backup.v1:<id>', str_repeat("\x02",16)))
    expect(encodeBase64(deriveBackupFileKey(ACCOUNT_KEY, SALT, OWNER_ID))).toBe('QXucRGAdXGLhVNO217RGzW0XMENTUX5PM6E2D4mLtPk=');
  });

  it('seals with the granted key so the owner key opens it again', () => {
    const fileKey = deriveBackupFileKey(ACCOUNT_KEY, SALT, OWNER_ID);
    const payload = { topics: [{ id: 't1', title: 'Cell biology' }] };
    const envelope = sealBackup(payload, { fileKey, salt: SALT, accountId: OWNER_ID }, predictableBytes, '2026-11-24T10:00:00.000Z');

    expect(envelope).toMatchObject({ format: BACKUP_FORMAT, version: 1, accountId: OWNER_ID, salt: encodeBase64(SALT) });
    expect(envelope.ciphertext).not.toContain('Cell biology');
    const reDerived = deriveBackupFileKey(ACCOUNT_KEY, decodeBase64(envelope.salt), envelope.accountId);
    expect(openBackup(envelope, reDerived)).toEqual(payload);
  });

  it('refuses a changed header or a wrong key', () => {
    const fileKey = deriveBackupFileKey(ACCOUNT_KEY, SALT, OWNER_ID);
    const envelope = sealBackup({ ok: true }, { fileKey, salt: SALT, accountId: OWNER_ID }, predictableBytes);
    expect(() => openBackup({ ...envelope, accountId: 'someone-else' }, fileKey)).toThrow();
    expect(() => openBackup(envelope, new Uint8Array(32).fill(9))).toThrow();
  });

  it('refuses a key or salt of the wrong length', () => {
    expect(() => sealBackup({}, { fileKey: new Uint8Array(16), salt: SALT, accountId: OWNER_ID }, predictableBytes)).toThrow(/not valid/);
  });
});

const PAYLOAD: BackupPayload = {
  schemaVersion: 3,
  tables: { topics: [{ id: 't1', title: 'Cell biology' }] } as unknown as BackupPayload['tables'],
  settings: { lowPointsAlertOn: 1, lowPointsThresholdUnits: 80 },
  photo: { base64Jpeg: 'AAAA' },
};
const IDENTITY = { accountId: OWNER_ID, key: ACCOUNT_KEY };
const SEALED_AT = '2026-12-07T10:00:00.000Z';

const codeOf = (action: () => unknown) => {
  try {
    action();
  } catch (error) {
    return error instanceof BackupError ? error.code : `not a BackupError: ${String(error)}`;
  }
  return 'no error';
};

describe('sealing for the signed-in account', () => {
  it('round-trips the payload through the file text, with a fresh salt per file', () => {
    const first = sealWithAccountKey(PAYLOAD, IDENTITY, predictableBytes, SEALED_AT);
    const second = sealWithAccountKey(PAYLOAD, IDENTITY, (count) => predictableBytes(count).map((byte) => byte + 1), SEALED_AT);
    expect(first.salt).not.toBe(second.salt);
    expect(first.ciphertext).not.toContain('Cell biology');
    expect(openWithAccountKey(parseEnvelope(JSON.stringify(first)), IDENTITY)).toEqual(PAYLOAD);
    expect(openWithAccountKey(second, IDENTITY)).toEqual(PAYLOAD);
  });

  it('opens a hand-over file (sealed with the one-file key) with the owner’s account key (AC17)', () => {
    const fileKey = deriveBackupFileKey(ACCOUNT_KEY, SALT, OWNER_ID);
    const envelope = sealBackup(PAYLOAD, { fileKey, salt: SALT, accountId: OWNER_ID }, predictableBytes, SEALED_AT);
    expect(openWithAccountKey(parseEnvelope(JSON.stringify(envelope)), IDENTITY)).toEqual(PAYLOAD);
  });

  it('refuses another account’s file by its header, before any key work (AC14)', () => {
    const envelope = sealWithAccountKey(PAYLOAD, IDENTITY, predictableBytes, SEALED_AT);
    expect(codeOf(() => openWithAccountKey(envelope, { accountId: 'someone-else', key: ACCOUNT_KEY }))).toBe('wrong-account');
  });

  it('refuses a wrong key, a changed header and a changed byte of the ciphertext (AC16)', () => {
    const envelope = sealWithAccountKey(PAYLOAD, IDENTITY, predictableBytes, SEALED_AT);
    expect(codeOf(() => openWithAccountKey(envelope, { ...IDENTITY, key: new Uint8Array(32).fill(9) }))).toBe('cannot-open');
    expect(codeOf(() => openWithAccountKey({ ...envelope, createdAt: '2020-01-01T00:00:00.000Z' }, IDENTITY))).toBe('cannot-open');
    const bytes = decodeBase64(envelope.ciphertext);
    bytes[10] ^= 1;
    expect(codeOf(() => openWithAccountKey({ ...envelope, ciphertext: encodeBase64(bytes) }, IDENTITY))).toBe('cannot-open');
  });

  it('refuses a file that opens but is not a payload as damaged', () => {
    const fileKey = deriveBackupFileKey(ACCOUNT_KEY, SALT, OWNER_ID);
    const envelope = sealBackup({ surprise: true }, { fileKey, salt: SALT, accountId: OWNER_ID }, predictableBytes, SEALED_AT);
    expect(codeOf(() => openWithAccountKey(envelope, IDENTITY))).toBe('damaged');
  });
});

describe('reading a file’s text', () => {
  const text = JSON.stringify(sealWithAccountKey(PAYLOAD, IDENTITY, predictableBytes, SEALED_AT));

  it('refuses a truncated file as incomplete (AC16)', () => {
    expect(codeOf(() => parseEnvelope(text.slice(0, text.length - 40)))).toBe('incomplete');
  });

  it('refuses a file that is not ours, and files of another version', () => {
    expect(codeOf(() => parseEnvelope('hello'))).toBe('not-a-backup');
    expect(codeOf(() => parseEnvelope(JSON.stringify({ format: 'gradely.backup', version: 2 })))).toBe('not-a-backup');
    expect(codeOf(() => parseEnvelope(text.replace('"version":1', '"version":2')))).toBe('newer-format');
    expect(codeOf(() => parseEnvelope(text.replace('"version":1', '"version":0')))).toBe('older-format');
    expect(codeOf(() => parseEnvelope(JSON.stringify({ format: BACKUP_FORMAT, version: 1 })))).toBe('damaged');
  });

  it('reads the header from the first bytes alone, even when the rest is cut off', () => {
    const head = text.slice(0, 300);
    expect(readEnvelopeHeader(head)).toEqual({ format: BACKUP_FORMAT, version: 1, accountId: OWNER_ID, createdAt: SEALED_AT, salt: expect.any(String), nonce: expect.any(String) });
    expect(readEnvelopeHeader(text)?.accountId).toBe(OWNER_ID);
  });

  it('gives null for what the list cannot describe, and the reason when asked', () => {
    expect(readEnvelopeHeader('not json at all')).toBeNull();
    expect(readEnvelopeHeader('{"some":"other app"}')).toBeNull();
    expect(codeOf(() => parseEnvelopeHeader('{"some":"other app"}'))).toBe('not-a-backup');
    expect(codeOf(() => parseEnvelopeHeader(text.slice(0, 300).replace('"version":1', '"version":2')))).toBe('newer-format');
  });
});
