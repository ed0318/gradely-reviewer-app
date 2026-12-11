import * as Crypto from 'expo-crypto';
import { confirmHandover, sendHandoverCode, type HandoverCodeSent } from '@/api/handover';
import { decodeBase64, encodeBase64 } from '@/lib/base64';
import { buildBackupPayload } from '@/features/backup/backupBuilder';
import { BACKUP_SALT_BYTES, type FileKeyGrant } from '@/features/backup/backupEnvelope';
import { writeBackupForOwner } from '@/features/backup/backupFiles';
import { logAction } from '@/devLog/actionLog';

/**
 * The hand-over's steps that leave the screen: the owner's emailed code, the
 * key it releases, and the sealed backup of the owner's topics and exams (the
 * same file Back up now writes, so it restores on the owner's next phone).
 */

export function sendCodeToOwner(ownerAccountId: string): Promise<HandoverCodeSent> {
  logAction('Hand-over › Send code');
  return sendHandoverCode(ownerAccountId);
}

export type CodeConfirmation = { kind: 'owner_gone' } | { kind: 'confirmed'; grant: FileKeyGrant };

/** Spends the owner's code. The phone picks the salt; the server returns the key for that one file. */
export async function confirmOwnerCode(ownerAccountId: string, code: string): Promise<CodeConfirmation> {
  logAction('Hand-over › Confirm code');
  const salt = Crypto.getRandomBytes(BACKUP_SALT_BYTES);
  const confirmation = await confirmHandover({ ownerId: ownerAccountId, code, saltBase64: encodeBase64(salt) });
  if (confirmation.isOwnerGone || !confirmation.fileKey) return { kind: 'owner_gone' };
  return { kind: 'confirmed', grant: { fileKey: decodeBase64(confirmation.fileKey), salt, accountId: confirmation.ownerAccountId ?? ownerAccountId } };
}

export type HandoverBackupFile = { uri: string; sizeBytes: number; createdAt: string };

/** Seals every topic, question, exam and attempt on the phone, and the profile photo, into one file only the owner can open. */
export async function backUpOwnersData(grant: FileKeyGrant): Promise<HandoverBackupFile> {
  logAction('Hand-over › Back up owner');
  const file = writeBackupForOwner(await buildBackupPayload(), grant);
  return { uri: file.uri, sizeBytes: file.size, createdAt: file.createdAt };
}
