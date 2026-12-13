import { UNITS_PER_POINT } from '@/lib/pointUnits';
import { computeAdWindow } from './mockAds';
import { appendLedgerRow } from './mockLedger';
import type { MockAnswer, MockContext } from './mockServer';
import { MOCK_SEND_SETTINGS, type MockSendSettings, type MockTransfer, type MockUser } from './mockState';

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_DAY = 86_400;

/**
 * The dummy server's points transfers, with the rules reviewer-api will have
 * (docs/specs/reviewer-points-themes.md, Transfers; docs/specs/reviewer-user-id-send.md):
 * the recipient is found by User ID (exact, capital and small letters differ) and looked
 * up last, only the sendable part of the balance can be sent, a day's sending is capped
 * in Asia/Manila time, checks are limited per minute and per day, and a retried send
 * with the same idempotency key is the same send.
 */

const settingsOf = (context: MockContext): MockSendSettings => context.sendSettings ?? MOCK_SEND_SETTINGS;

const ok = (result: unknown, message: string, status = 200): MockAnswer => ({ status, body: { success: true, message, result } });
const refuse = (status: number, code: string, message: string, errors?: Record<string, string[]>, headers?: Record<string, string>): MockAnswer => ({
  status,
  body: { success: false, code, message, ...(errors ? { errors } : {}) },
  ...(headers ? { headers } : {}),
});

/** Only the ends are trimmed; the case is never changed, because the server matches the ID exactly. */
const normalizePublicId = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/** "Ben C.": the first name and the last initial; "User BenC4k9" when the account has no name. Never an email. */
export function describeMockAccount(user: MockUser): string {
  const firstName = user.firstName.trim();
  if (!firstName) return `User ${user.publicId}`;
  const lastInitial = user.lastName.trim()[0];
  return lastInitial ? `${firstName} ${lastInitial.toUpperCase()}.` : firstName;
}

type TransferRequest = { recipientPublicId: string; points: number };

/**
 * The shared checks, in reviewer-api's order (D8): sending switched off, self,
 * not enough sendable points, the day's limit, and the recipient lookup LAST, so
 * guessing IDs needs bought points and room in the day. Returns a refusal, or the recipient.
 */
function checkTransfer(context: MockContext, sender: MockUser, request: TransferRequest): MockAnswer | MockUser {
  const settings = settingsOf(context);
  const units = request.points * UNITS_PER_POINT;
  if (!settings.enabled) return refuse(403, 'sending_disabled', 'Sending is not available right now.');
  if (request.recipientPublicId === sender.publicId) return refuse(422, 'cannot_send_to_self', 'You cannot send points to yourself. Enter a friend\'s User ID.');
  if (units > sender.sendableUnits) return refuse(402, 'insufficient_sendable_points', 'You do not have that many points to send.');
  if (isOverDailyLimit(context, sender, request.points)) return refuse(429, 'send_limit_reached', 'You have reached the sending limit for today.');
  const recipient = context.state.users.find((user) => user.publicId === request.recipientPublicId);
  if (!recipient) return refuse(404, 'recipient_not_found', 'No Gradely Reviewer account has this User ID. Check it, including capital and small letters, then try again.');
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

/**
 * The `points-transfer` limiter (10 a minute, 60 a day per account), which runs before anything else
 * and counts every request. The answer is 429 `too_many_requests` with `Retry-After` in seconds:
 * over an hour for the day cap, up to a minute for the minute cap.
 */
function limitTransferChecks(context: MockContext, sender: MockUser): MockAnswer | null {
  const settings = settingsOf(context);
  const nowMs = context.now().getTime();
  const earlier = context.state.transferChecks.filter((check) => check.userId === sender.id && nowMs - new Date(check.at).getTime() < SECONDS_PER_DAY * 1_000);
  context.state.transferChecks = [...context.state.transferChecks.filter((check) => check.userId !== sender.id), ...earlier, { userId: sender.id, at: context.now().toISOString() }];
  const waitSeconds = (checks: Array<{ at: string }>, windowSeconds: number) => Math.max(1, Math.ceil((new Date(checks[0].at).getTime() + windowSeconds * 1_000 - nowMs) / 1_000));
  if (earlier.length >= settings.checksPerDay) return refuse(429, 'too_many_requests', 'Too many tries. Please try again tomorrow.', undefined, { 'Retry-After': String(waitSeconds(earlier, SECONDS_PER_DAY)) });
  const lastMinute = earlier.filter((check) => nowMs - new Date(check.at).getTime() < SECONDS_PER_MINUTE * 1_000);
  if (lastMinute.length >= settings.checksPerMinute) return refuse(429, 'too_many_requests', 'Too many tries. Please wait a minute and try again.', undefined, { 'Retry-After': String(waitSeconds(lastMinute, SECONDS_PER_MINUTE)) });
  return null;
}

/** Reads and validates the body; a refusal when it is not a User ID of 7 letters and numbers and a whole number of points. */
function readRequest(context: MockContext, body: Record<string, unknown>): MockAnswer | TransferRequest {
  const recipientPublicId = normalizePublicId(body.recipient_public_id);
  const points = body.points;
  const errors: Record<string, string[]> = {};
  if (recipientPublicId === '') errors.recipient_public_id = ['Enter their User ID.'];
  else if (!/^[A-Za-z0-9]{7}$/.test(recipientPublicId)) errors.recipient_public_id = ['A User ID is 7 letters and numbers, with no spaces or symbols. Check it and try again.'];
  const max = settingsOf(context).maxPointsPerSend;
  if (typeof points !== 'number' || !Number.isInteger(points) || points < 1 || points > max) errors.points = [`The points field must be a whole number from 1 to ${max}.`];
  if (Object.keys(errors).length > 0) return refuse(422, 'validation_failed', Object.values(errors)[0][0], errors);
  return { recipientPublicId, points: points as number };
}

/** `POST /points/transfers/preview`: who would get it and what the sender would have left. Writes nothing. */
export function previewMockTransfer(context: MockContext, sender: MockUser, body: Record<string, unknown>): MockAnswer {
  const limited = limitTransferChecks(context, sender);
  if (limited) return limited;
  const request = readRequest(context, body);
  if ('status' in request) return request;
  const recipient = checkTransfer(context, sender, request);
  if ('status' in recipient) return recipient;
  const units = request.points * UNITS_PER_POINT;
  return ok(
    {
      recipient: { display_name: describeMockAccount(recipient), public_id: recipient.publicId },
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
    recipient: { display_name: transfer.recipientName, public_id: transfer.recipientPublicId },
    points: transfer.points,
    units: transfer.units,
    balance_units: transfer.balanceUnits,
    sendable_units: transfer.sendableUnits,
    sent_at: transfer.sentAt,
    is_replay: isReplay,
  };
}

/**
 * `POST /points/transfers`. The same key with the same User ID and points is a
 * replay (200, the first answer, `is_replay: true`); with different ones it is
 * 409. Otherwise the checks run again, and two ledger rows are written.
 */
export function sendMockTransfer(context: MockContext, sender: MockUser, body: Record<string, unknown>): MockAnswer {
  const limited = limitTransferChecks(context, sender);
  if (limited) return limited;
  const key = typeof body.idempotency_key === 'string' ? body.idempotency_key.trim() : '';
  if (!key) return refuse(422, 'validation_failed', 'The idempotency key field is required.', { idempotency_key: ['The idempotency key field is required.'] });
  const request = readRequest(context, body);
  if ('status' in request) return request;

  const earlier = context.state.transfers.find((transfer) => transfer.senderId === sender.id && transfer.idempotencyKey === key);
  if (earlier) {
    if (earlier.recipientPublicId !== request.recipientPublicId || earlier.points !== request.points) return refuse(409, 'idempotency_key_reused', 'That request key was already used for a different transfer.');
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
    recipientPublicId: recipient.publicId,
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
