import { UNITS_PER_POINT } from '@/lib/pointUnits';
import { computeAdWindow } from './mockAds';
import { appendLedgerRow } from './mockLedger';
import type { MockAnswer, MockContext } from './mockServer';
import { MOCK_SEND_SETTINGS, type MockSendSettings, type MockTransfer, type MockUser } from './mockState';

/**
 * The dummy server's points transfers, with the rules reviewer-api will have
 * (docs/specs/reviewer-points-themes.md, Transfers): the recipient is found by
 * email, only the sendable part of the balance can be sent, a day's sending is
 * capped in Asia/Manila time, and a retried send with the same idempotency key
 * is the same send.
 */

const MAX_EMAIL_LENGTH = 254;

const settingsOf = (context: MockContext): MockSendSettings => context.sendSettings ?? MOCK_SEND_SETTINGS;

const ok = (result: unknown, message: string, status = 200): MockAnswer => ({ status, body: { success: true, message, result } });
const refuse = (status: number, code: string, message: string, errors?: Record<string, string[]>): MockAnswer => ({
  status,
  body: { success: false, code, message, ...(errors ? { errors } : {}) },
});

const normalizeEmail = (value: unknown) => (typeof value === 'string' ? value.trim().toLowerCase() : '');
const isEmail = (value: string) => value.length <= MAX_EMAIL_LENGTH && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/** "Ben C.": the first name and the last initial; the masked email ("b•••n@example.com") when the account has no name. */
export function describeMockAccount(user: MockUser): string {
  const firstName = user.firstName.trim();
  if (!firstName) {
    const [name, domain] = user.email.split('@');
    return `${name[0]}•••${name.slice(-1)}@${domain}`;
  }
  const lastInitial = user.lastName.trim()[0];
  return lastInitial ? `${firstName} ${lastInitial.toUpperCase()}.` : firstName;
}

type TransferRequest = { email: string; points: number };

/**
 * The shared checks, in reviewer-api's order: sending switched off (before any
 * lookup, so a disabled feature reveals nothing), self, unknown recipient, not
 * enough sendable points, the day's limit. Returns a refusal, or the recipient.
 */
function checkTransfer(context: MockContext, sender: MockUser, request: TransferRequest): MockAnswer | MockUser {
  const settings = settingsOf(context);
  const units = request.points * UNITS_PER_POINT;
  if (!settings.enabled) return refuse(403, 'sending_disabled', 'Sending is not available right now.');
  if (request.email === sender.email) return refuse(422, 'cannot_send_to_self', 'You cannot send points to yourself.');
  const recipient = context.state.users.find((user) => user.email === request.email);
  if (!recipient) return refuse(404, 'recipient_not_found', 'No account uses that email.');
  if (units > sender.sendableUnits) return refuse(402, 'insufficient_sendable_points', 'You do not have that many points to send.');
  if (isOverDailyLimit(context, sender, request.points)) return refuse(429, 'send_limit_reached', 'You have reached the sending limit for today.');
  return recipient;
}

/** The 6th send in a Manila day, or one that takes the day past its points cap. */
function isOverDailyLimit(context: MockContext, sender: MockUser, points: number): boolean {
  const settings = settingsOf(context);
  const day = computeAdWindow(context.now(), 24);
  const sentToday = context.state.transfers.filter((transfer) => {
    const at = new Date(transfer.sentAt).getTime();
    return transfer.senderId === sender.id && at >= day.start.getTime() && at < day.nextResetAt.getTime();
  });
  const pointsToday = sentToday.reduce((total, transfer) => total + transfer.points, 0);
  return sentToday.length >= settings.sendsPerDay || pointsToday + points > settings.pointsPerDay;
}

/** Reads and validates the body; a refusal when it is not a usable email and whole number of points. */
function readRequest(context: MockContext, body: Record<string, unknown>): MockAnswer | TransferRequest {
  const email = normalizeEmail(body.email);
  const points = body.points;
  const errors: Record<string, string[]> = {};
  if (!isEmail(email)) errors.email = ['The email field must be a valid email address.'];
  const max = settingsOf(context).maxPointsPerSend;
  if (typeof points !== 'number' || !Number.isInteger(points) || points < 1 || points > max) errors.points = [`The points field must be a whole number from 1 to ${max}.`];
  if (Object.keys(errors).length > 0) return refuse(422, 'validation_failed', Object.values(errors)[0][0], errors);
  return { email, points: points as number };
}

/** `POST /points/transfers/preview`: who would get it and what the sender would have left. Writes nothing. */
export function previewMockTransfer(context: MockContext, sender: MockUser, body: Record<string, unknown>): MockAnswer {
  const request = readRequest(context, body);
  if ('status' in request) return request;
  const recipient = checkTransfer(context, sender, request);
  if ('status' in recipient) return recipient;
  const units = request.points * UNITS_PER_POINT;
  return ok(
    {
      recipient: { display_name: describeMockAccount(recipient), email: recipient.email },
      points: request.points,
      units,
      balance_after_units: sender.balanceUnits - units,
      sendable_after_units: sender.sendableUnits - units,
    },
    'Transfer checked.',
  );
}

function toTransferResult(transfer: MockTransfer, isReplay: boolean) {
  return {
    transfer_id: transfer.transferId,
    recipient: { display_name: transfer.recipientName, email: transfer.recipientEmail },
    points: transfer.points,
    units: transfer.units,
    balance_units: transfer.balanceUnits,
    sendable_units: transfer.sendableUnits,
    sent_at: transfer.sentAt,
    is_replay: isReplay,
  };
}

/**
 * `POST /points/transfers`. The same key with the same email and points is a
 * replay (200, the first answer, `is_replay: true`); with different ones it is
 * 409. Otherwise the checks run again, and two ledger rows are written.
 */
export function sendMockTransfer(context: MockContext, sender: MockUser, body: Record<string, unknown>): MockAnswer {
  const key = typeof body.idempotency_key === 'string' ? body.idempotency_key.trim() : '';
  if (!key) return refuse(422, 'validation_failed', 'The idempotency key field is required.', { idempotency_key: ['The idempotency key field is required.'] });
  const request = readRequest(context, body);
  if ('status' in request) return request;

  const earlier = context.state.transfers.find((transfer) => transfer.senderId === sender.id && transfer.idempotencyKey === key);
  if (earlier) {
    if (earlier.recipientEmail !== request.email || earlier.points !== request.points) return refuse(409, 'idempotency_key_reused', 'That request key was already used for a different transfer.');
    return ok(toTransferResult(earlier, true), 'Points sent.');
  }

  const recipient = checkTransfer(context, sender, request);
  if ('status' in recipient) return recipient;
  const units = request.points * UNITS_PER_POINT;
  const outRow = appendLedgerRow(context, sender, { type: 'transfer_out', units: -units, counterpartyId: recipient.id });
  appendLedgerRow(context, recipient, { type: 'transfer_in', units, counterpartyId: sender.id });
  const transfer: MockTransfer = {
    transferId: context.createId(),
    senderId: sender.id,
    idempotencyKey: key,
    recipientEmail: recipient.email,
    recipientName: describeMockAccount(recipient),
    points: request.points,
    units,
    balanceUnits: outRow.balanceAfterUnits,
    sendableUnits: outRow.sendableAfterUnits,
    sentAt: outRow.createdAt,
  };
  context.state.transfers.push(transfer);
  return ok(toTransferResult(transfer, false), 'Points sent.', 201);
}
