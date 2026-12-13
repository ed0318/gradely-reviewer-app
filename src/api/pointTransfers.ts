import { requestResult } from './client';

/** Sending points to another account. Points are integer units (1 point = 4 units). */

export type TransferRecipient = {
  /** "Ben C.", or "User BenC4k9" when the account has no name. Never an email. */
  displayName: string;
  /** The recipient's User ID. Null only on an old local row whose recipient was deleted; never null for a new send. */
  publicId: string | null;
};

type RecipientPayload = { display_name: string; public_id: string | null };

const toRecipient = (payload: RecipientPayload): TransferRecipient => ({ displayName: payload.display_name, publicId: payload.public_id ?? null });

export type TransferRequest = {
  /** The recipient's 7-character User ID, exactly as the server knows it (capital and small letters count). */
  recipientPublicId: string;
  /** Whole points. */
  points: number;
  signal?: AbortSignal;
};

/** What a send would do, from the server: who gets it, and what the sender would have left. */
export type TransferPreview = {
  recipient: TransferRecipient;
  points: number;
  units: number;
  balanceAfterUnits: number;
  sendableAfterUnits: number;
};

type TransferPreviewPayload = {
  recipient: RecipientPayload;
  points: number;
  units: number;
  balance_after_units: number;
  sendable_after_units: number;
};

/**
 * Checks a send without making it. Throws `ApiError` with `validation_failed`,
 * `cannot_send_to_self`, `recipient_not_found`, `insufficient_sendable_points`,
 * `send_limit_reached`, `sending_disabled` or `too_many_requests` (its `retryAfterSeconds`
 * tells the per-minute cap from the 60-a-day one), and `OfflineError` with no answer.
 */
export async function previewTransfer({ recipientPublicId, points, signal }: TransferRequest): Promise<TransferPreview> {
  const payload = await requestResult<TransferPreviewPayload>('/points/transfers/preview', {
    method: 'POST',
    body: { recipient_public_id: recipientPublicId, points },
    signal,
  });
  return {
    recipient: toRecipient(payload.recipient),
    points: payload.points,
    units: payload.units,
    balanceAfterUnits: payload.balance_after_units,
    sendableAfterUnits: payload.sendable_after_units,
  };
}

export type SendPointsRequest = TransferRequest & {
  /** A UUID made once per confirm and reused on every retry, so a retry never sends twice. */
  idempotencyKey: string;
};

export type SentTransfer = {
  transferId: string;
  recipient: TransferRecipient;
  points: number;
  units: number;
  balanceUnits: number;
  sendableUnits: number;
  sentAt: string;
  /** True when the server had already made this send and answered with the first result. */
  isReplay: boolean;
};

type SentTransferPayload = {
  transfer_id: string;
  recipient: RecipientPayload;
  points: number;
  units: number;
  balance_units: number;
  sendable_units: number;
  sent_at: string;
  is_replay: boolean;
};

/**
 * Sends the points. The same errors as `previewTransfer`, re-checked by the
 * server, and `idempotency_key_reused` (409) when the key was used for a
 * different User ID or amount. `OfflineError` with reason `timeout` means the
 * send may have gone through: retry with the same key, never a new one.
 */
export async function sendPoints({ idempotencyKey, recipientPublicId, points, signal }: SendPointsRequest): Promise<SentTransfer> {
  const payload = await requestResult<SentTransferPayload>('/points/transfers', {
    method: 'POST',
    body: { idempotency_key: idempotencyKey, recipient_public_id: recipientPublicId, points },
    signal,
  });
  return {
    transferId: payload.transfer_id,
    recipient: toRecipient(payload.recipient),
    points: payload.points,
    units: payload.units,
    balanceUnits: payload.balance_units,
    sendableUnits: payload.sendable_units,
    sentAt: payload.sent_at,
    isReplay: payload.is_replay,
  };
}
