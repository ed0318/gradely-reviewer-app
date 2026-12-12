import { describe, expect, it } from 'vitest';
import { ApiError, OfflineError } from '@/api/errors';
import type { SentTransfer, TransferPreview } from '@/api/pointTransfers';
import { classifySendFailure, type SendFailure } from '../sendFailure';
import { canChange, canSend, createInitialSendState, readPointsText, resolveBackAction, sendReducer, type SendAction, type SendState } from '../sendPointsState';
import { describeConfirmProblem, describeConfirmTitle, describeDoneTitle, describeEmailError, describeFormBanner, describePointsError } from '../sendWords';

const PREVIEW: TransferPreview = { recipient: { displayName: 'Ben C.', email: 'ben@example.com' }, points: 50, units: 200, balanceAfterUnits: 368, sendableAfterUnits: 368 };
const SENT: SentTransfer = { transferId: 't-1', recipient: PREVIEW.recipient, points: 50, units: 200, balanceUnits: 368, sendableUnits: 368, sentAt: '2026-12-07T05:00:00Z', isReplay: false };
const REQUEST = { email: 'ben@example.com', points: 50 };

const run = (state: SendState, ...actions: SendAction[]) => actions.reduce(sendReducer, state);

const typed = run(createInitialSendState(), { type: 'email_edited', text: 'Ben@Example.com' }, { type: 'points_edited', text: '50' });
const checking = run(typed, { type: 'check_started', request: REQUEST, pointsText: '50' });
const confirm = run(checking, { type: 'check_succeeded', preview: PREVIEW, idempotencyKey: 'key-1' });
const sending = run(confirm, { type: 'send_started' });
const unclear = run(sending, { type: 'request_failed', failure: { kind: 'unclear' } });

describe('the happy path', () => {
  it('goes form → checking → confirm → sending → done, making the key when confirm opens', () => {
    expect(typed.step).toBe('form');
    expect(checking.step).toBe('checking');
    expect(checking.idempotencyKey).toBeNull();
    expect(confirm).toMatchObject({ step: 'confirm', idempotencyKey: 'key-1', preview: PREVIEW, request: REQUEST });
    expect(sending.step).toBe('sending');
    expect(run(sending, { type: 'send_succeeded', sent: SENT })).toMatchObject({ step: 'done', sent: SENT });
  });

  it('shows the default in the box until something is typed', () => {
    expect(readPointsText(createInitialSendState(), '10')).toBe('10');
    expect(readPointsText(typed, '10')).toBe('50');
  });
});

describe('editing', () => {
  it('clears the field error and a note above Continue, but not "sending is switched off"', () => {
    const limited = run(checking, { type: 'request_failed', failure: { kind: 'limit' } });
    expect(limited.banner).toBe('limit');
    expect(run(limited, { type: 'points_edited', text: '40' }).banner).toBeNull();
    const disabled = run(checking, { type: 'request_failed', failure: { kind: 'disabled' } });
    expect(run(disabled, { type: 'email_edited', text: 'x@y.co' }).banner).toBe('disabled');
    const wrongEmail = run(checking, { type: 'request_failed', failure: { kind: 'not_found' } });
    expect(wrongEmail.emailError).toBe('not_found');
    expect(run(wrongEmail, { type: 'email_edited', text: 'ben2@example.com' }).emailError).toBeNull();
  });

  it('keeps the points as typed (trimmed), and ignores edits once the form is left', () => {
    expect(run(typed, { type: 'points_edited', text: ' 42 ' }).pointsText).toBe('42');
    expect(run(typed, { type: 'points_edited', text: '4a2' }).pointsText).toBe('4a2');
    expect(run(checking, { type: 'email_edited', text: 'other@example.com' }).email).toBe('Ben@Example.com');
  });

  it('keeps what was typed when the server refuses', () => {
    const refused = run(checking, { type: 'request_failed', failure: { kind: 'not_found' } });
    expect(refused).toMatchObject({ step: 'form', email: 'Ben@Example.com', pointsText: '50', emailError: 'not_found' });
  });

  it('shows client errors without leaving the form', () => {
    const rejected = run(typed, { type: 'form_rejected', emailError: 'invalid', pointsError: 'invalid', pointsText: '50' });
    expect(rejected).toMatchObject({ step: 'form', emailError: 'invalid', pointsError: 'invalid' });
  });

  it('a disabled account cannot start a check', () => {
    const disabled = run(checking, { type: 'request_failed', failure: { kind: 'disabled' } });
    expect(sendReducer(disabled, { type: 'check_started', request: REQUEST, pointsText: '50' }).step).toBe('form');
  });
});

describe('failures while checking go back to the form with the message in the right place', () => {
  const failTo = (kind: SendFailure['kind']) => run(checking, { type: 'request_failed', failure: { kind } });

  it('maps each failure to its field or note', () => {
    expect(failTo('not_found')).toMatchObject({ step: 'form', emailError: 'not_found' });
    expect(failTo('self')).toMatchObject({ emailError: 'self' });
    expect(failTo('invalid_email')).toMatchObject({ emailError: 'invalid' });
    expect(failTo('over_sendable')).toMatchObject({ pointsError: 'over_sendable' });
    expect(failTo('invalid_points')).toMatchObject({ pointsError: 'invalid' });
    expect(failTo('limit')).toMatchObject({ banner: 'limit' });
    expect(failTo('disabled')).toMatchObject({ banner: 'disabled' });
    expect(failTo('throttled')).toMatchObject({ banner: 'throttled' });
    expect(failTo('offline')).toMatchObject({ banner: 'offline' });
    expect(failTo('unclear')).toMatchObject({ banner: 'offline' });
    expect(failTo('server')).toMatchObject({ banner: 'server' });
  });

  it('a cancelled check returns to the form, and a late answer is then ignored', () => {
    const cancelled = run(checking, { type: 'check_cancelled' });
    expect(cancelled.step).toBe('form');
    expect(sendReducer(cancelled, { type: 'check_succeeded', preview: PREVIEW, idempotencyKey: 'late' }).step).toBe('form');
    expect(sendReducer(cancelled, { type: 'request_failed', failure: { kind: 'limit' } }).banner).toBeNull();
  });
});

describe('the confirm step', () => {
  it('AC24: Change drops the preview and the key, and keeps the typed email and points', () => {
    expect(canChange(confirm)).toBe(true);
    const changed = run(confirm, { type: 'change_pressed' });
    expect(changed).toMatchObject({ step: 'form', preview: null, idempotencyKey: null, request: null, email: 'Ben@Example.com', pointsText: '50' });
  });

  it('a second tap while sending does nothing', () => {
    expect(sendReducer(sending, { type: 'send_started' })).toBe(sending);
    expect(resolveBackAction(sending)).toBe('none');
    expect(sendReducer(sending, { type: 'change_pressed' })).toBe(sending);
  });

  it('offline while sending is unclear: the send may have landed, so the key stays, Change is hidden and Try again reuses the key', () => {
    const offline = run(sending, { type: 'request_failed', failure: { kind: 'offline' } });
    expect(offline).toMatchObject({ step: 'confirm', confirmProblem: 'unclear', idempotencyKey: 'key-1' });
    expect(canChange(offline)).toBe(false);
    expect(sendReducer(offline, { type: 'change_pressed' })).toBe(offline);
    expect(resolveBackAction(offline)).toBe('leave');
    expect(run(offline, { type: 'send_started' })).toMatchObject({ step: 'sending', idempotencyKey: 'key-1' });
  });

  it('an unclear answer hides Change, keeps the key, and Back leaves instead of changing', () => {
    expect(unclear).toMatchObject({ step: 'confirm', confirmProblem: 'unclear', idempotencyKey: 'key-1' });
    expect(canChange(unclear)).toBe(false);
    expect(canSend(unclear)).toBe(true);
    expect(sendReducer(unclear, { type: 'change_pressed' })).toBe(unclear);
    expect(resolveBackAction(unclear)).toBe('leave');
    const server = run(sending, { type: 'request_failed', failure: { kind: 'server' } });
    expect(canChange(server)).toBe(false);
  });

  it('a replay after an unclear answer lands on done like any send', () => {
    expect(run(unclear, { type: 'send_started' }, { type: 'send_succeeded', sent: { ...SENT, isReplay: true } }).step).toBe('done');
  });

  it('a definite refusal at send time returns to the form and drops the key', () => {
    for (const kind of ['not_found', 'self', 'over_sendable', 'limit', 'disabled', 'throttled'] as const) {
      const refused = run(sending, { type: 'request_failed', failure: { kind } });
      expect(refused, kind).toMatchObject({ step: 'form', idempotencyKey: null, preview: null });
    }
  });

  it('a reused key says the details changed, and only Change is left', () => {
    const changed = run(sending, { type: 'request_failed', failure: { kind: 'key_reused' } });
    expect(changed.confirmProblem).toBe('changed');
    expect(canSend(changed)).toBe(false);
    expect(canChange(changed)).toBe(true);
    expect(sendReducer(changed, { type: 'send_started' })).toBe(changed);
  });
});

describe('Back', () => {
  it('leaves from the form and from done, cancels a check, and steps back from a clean confirm', () => {
    expect(resolveBackAction(typed)).toBe('leave');
    expect(resolveBackAction(checking)).toBe('cancel_check');
    expect(resolveBackAction(confirm)).toBe('change');
    expect(resolveBackAction(run(sending, { type: 'send_succeeded', sent: SENT }))).toBe('leave');
  });
});

describe('classifying what a call threw', () => {
  const api = (status: number, code: ApiError['code'], fieldErrors: Record<string, string[]> | null = null) => new ApiError(status, code, 'msg', fieldErrors);

  it('reads the code, never the message', () => {
    expect(classifySendFailure(api(404, 'recipient_not_found'))).toEqual({ kind: 'not_found' });
    expect(classifySendFailure(api(422, 'cannot_send_to_self'))).toEqual({ kind: 'self' });
    expect(classifySendFailure(api(402, 'insufficient_sendable_points'))).toEqual({ kind: 'over_sendable' });
    expect(classifySendFailure(api(429, 'send_limit_reached'))).toEqual({ kind: 'limit' });
    expect(classifySendFailure(api(403, 'sending_disabled'))).toEqual({ kind: 'disabled' });
    expect(classifySendFailure(api(429, 'too_many_requests'))).toEqual({ kind: 'throttled' });
    expect(classifySendFailure(api(409, 'idempotency_key_reused'))).toEqual({ kind: 'key_reused' });
    expect(classifySendFailure(api(422, 'validation_failed', { points: ['bad'] }))).toEqual({ kind: 'invalid_points' });
    expect(classifySendFailure(api(422, 'validation_failed', { email: ['bad'] }))).toEqual({ kind: 'invalid_email' });
    expect(classifySendFailure(api(500, 'server_error'))).toEqual({ kind: 'server' });
    expect(classifySendFailure(new Error('boom'))).toEqual({ kind: 'server' });
  });

  it('a dropped connection means nothing was sent; a timeout means it may have been', () => {
    expect(classifySendFailure(new OfflineError('unreachable'))).toEqual({ kind: 'offline' });
    expect(classifySendFailure(new OfflineError())).toEqual({ kind: 'offline' });
    expect(classifySendFailure(new OfflineError('timeout'))).toEqual({ kind: 'unclear' });
  });
});

describe('the words (copy deck)', () => {
  it('says the field errors', () => {
    expect(describeEmailError('invalid')).toBe('Enter a valid email.');
    expect(describeEmailError('not_found')).toBe('No Gradely Reviewer account uses this email. Check the spelling and try again.');
    expect(describeEmailError('self')).toBe("You cannot send points to yourself. Enter someone else's email.");
    expect(describePointsError('invalid', 95)).toBe('Enter a whole number from 1 to 95.');
    expect(describePointsError('over_sendable', 95, true)).toBe('You can send up to 95 points. Points from ads and points sent to you cannot be sent on.');
    expect(describePointsError('over_sendable', 95, false)).toBe('You can send up to 95 points. Points sent to you cannot be sent on.');
    expect(describePointsError('over_sendable', 1)).toContain('up to 1 point.');
    expect(describePointsError('over_sendable', 0)).toBe('You have no points to send. Only points you buy can be sent.');
    expect(describeEmailError(null)).toBeNull();
  });

  it('says the notes', () => {
    expect(describeFormBanner('limit').text).toBe("You have reached today's sending limit. Try again tomorrow.");
    expect(describeFormBanner('offline')).toMatchObject({ text: 'You are offline. Nothing was sent yet.', icon: 'wifi' });
    expect(describeConfirmProblem('unclear').text).toBe('No answer yet. Tap Try again. Your points will not be sent twice.');
    expect(describeConfirmProblem('changed').text).toBe('Something changed since you checked. Go back and check the details again.');
  });

  it('says the titles, singular for one point', () => {
    expect(describeConfirmTitle(50, 'Ben C.')).toBe('Send 50 points to Ben C.?');
    expect(describeConfirmTitle(1, 'Ben C.')).toBe('Send 1 point to Ben C.?');
    expect(describeDoneTitle(50, 'Ben C.')).toBe('Sent 50 points to Ben C.');
  });
});
