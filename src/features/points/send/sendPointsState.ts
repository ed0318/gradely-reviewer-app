import type { SentTransfer, TransferPreview } from '@/api/pointTransfers';
import { cleanPointsText, type PointsError, type RecipientIdError } from './sendPointsForm';
import type { SendFailure } from './sendFailure';

/**
 * Send points as a state machine: form → checking → confirm → sending → done.
 * Pure (state and action in, state out) so the rules are tested without a screen:
 * what each failure means on each step, when Change is allowed, and that the
 * idempotency key lives from the confirm step until Change.
 */
export type SendStep = 'form' | 'checking' | 'confirm' | 'sending' | 'done';

/** A note above Continue on the form. */
export type FormBanner = 'offline' | 'limit' | 'disabled' | 'throttled' | 'daily_checks' | 'server';

/**
 * What went wrong on the confirm step. With `unclear` and `server` the first
 * request may have landed, so Change (which drops the key) is not offered.
 * There is no "offline" here: once Send is tapped the request has left, and a
 * dropped connection cannot show that it never arrived.
 */
export type ConfirmProblem = 'unclear' | 'server' | 'changed';

export type SendRequest = { recipientPublicId: string; points: number };

export type SendState = {
  step: SendStep;
  /** The User ID box as typed or pasted (trimmed only when checked). */
  recipientId: string;
  /** Null until typed or stepped: the box then shows the default for the current maximum. */
  pointsText: string | null;
  recipientIdError: RecipientIdError | null;
  pointsError: PointsError | null;
  banner: FormBanner | null;
  /** What was checked: the exact User ID and points the key belongs to. */
  request: SendRequest | null;
  preview: TransferPreview | null;
  idempotencyKey: string | null;
  confirmProblem: ConfirmProblem | null;
  sent: SentTransfer | null;
};

export type SendAction =
  | { type: 'recipient_id_edited'; text: string }
  | { type: 'recipient_id_pasted'; text: string; error: RecipientIdError | null }
  | { type: 'points_edited'; text: string }
  | { type: 'recipient_id_blurred'; error: RecipientIdError | null }
  | { type: 'points_blurred'; error: PointsError | null }
  | { type: 'form_rejected'; recipientIdError: RecipientIdError | null; pointsError: PointsError | null; pointsText: string }
  | { type: 'check_started'; request: SendRequest; pointsText: string }
  | { type: 'check_cancelled' }
  | { type: 'check_succeeded'; preview: TransferPreview; idempotencyKey: string }
  | { type: 'send_started' }
  | { type: 'send_succeeded'; sent: SentTransfer }
  | { type: 'request_failed'; failure: SendFailure }
  | { type: 'change_pressed' };

export function createInitialSendState(): SendState {
  return {
    step: 'form',
    recipientId: '',
    pointsText: null,
    recipientIdError: null,
    pointsError: null,
    banner: null,
    request: null,
    preview: null,
    idempotencyKey: null,
    confirmProblem: null,
    sent: null,
  };
}

/** The points box's text: what was typed, or the default. */
export function readPointsText(state: SendState, defaultText: string): string {
  return state.pointsText ?? defaultText;
}

/** Change drops the key, so it is only offered when nothing could have been sent already. */
export function canChange(state: SendState): boolean {
  return state.step === 'confirm' && state.confirmProblem !== 'unclear' && state.confirmProblem !== 'server';
}

/** The primary button on confirm is hidden once the server said the details changed: only Change is left. */
export function canSend(state: SendState): boolean {
  return state.step === 'confirm' && state.confirmProblem !== 'changed';
}

export type BackAction = 'leave' | 'change' | 'cancel_check' | 'none';

/** What Back does: leave to the Points tab, step back to the form, cancel the check, or nothing while sending. */
export function resolveBackAction(state: SendState): BackAction {
  switch (state.step) {
    case 'checking':
      return 'cancel_check';
    case 'sending':
      return 'none';
    case 'confirm':
      return canChange(state) ? 'change' : 'leave';
    default:
      return 'leave';
  }
}

/** The form after a refusal: back on the form, with the message in the place the table puts it. The key is dropped. */
function backToForm(state: SendState, failure: SendFailure): SendState {
  const base: SendState = { ...state, step: 'form', request: null, preview: null, idempotencyKey: null, confirmProblem: null, recipientIdError: null, pointsError: null, banner: null };
  switch (failure.kind) {
    case 'not_found':
      return { ...base, recipientIdError: 'not_found' };
    case 'self':
      return { ...base, recipientIdError: 'self' };
    case 'invalid_recipient_id':
      return { ...base, recipientIdError: 'invalid' };
    case 'over_sendable':
      return { ...base, pointsError: 'over_sendable' };
    case 'invalid_points':
      return { ...base, pointsError: 'invalid' };
    case 'limit':
      return { ...base, banner: 'limit' };
    case 'disabled':
      return { ...base, banner: 'disabled' };
    case 'throttled':
      return { ...base, banner: 'throttled' };
    case 'throttled_daily':
      return { ...base, banner: 'daily_checks' };
    case 'offline':
    case 'unclear':
      return { ...base, banner: 'offline' };
    default:
      return { ...base, banner: 'server' };
  }
}

function failSending(state: SendState, failure: SendFailure): SendState {
  switch (failure.kind) {
    // Any lost answer while sending is unclear: the send may have landed, so the key is kept and Change is hidden.
    case 'offline':
    case 'unclear':
      return { ...state, step: 'confirm', confirmProblem: 'unclear' };
    case 'server':
      return { ...state, step: 'confirm', confirmProblem: 'server' };
    case 'key_reused':
      return { ...state, step: 'confirm', confirmProblem: 'changed' };
    default:
      // A definite refusal: nothing was sent, so the form shows why and the key is dropped.
      return backToForm(state, failure);
  }
}

/** A fresh edit clears the note above Continue, except "sending is switched off", which an edit cannot fix. */
const clearEditableBanner = (banner: FormBanner | null): FormBanner | null => (banner === 'disabled' ? banner : null);

export function sendReducer(state: SendState, action: SendAction): SendState {
  switch (action.type) {
    case 'recipient_id_edited':
      if (state.step !== 'form') return state;
      return { ...state, recipientId: action.text, recipientIdError: null, banner: clearEditableBanner(state.banner) };
    case 'recipient_id_pasted':
      if (state.step !== 'form') return state;
      // A paste is checked at once (the person did not type it, so there is no blur to wait for), and keeps only the trimmed text.
      return { ...state, recipientId: action.text, recipientIdError: action.error, banner: clearEditableBanner(state.banner) };
    case 'points_edited':
      if (state.step !== 'form') return state;
      return { ...state, pointsText: cleanPointsText(action.text), pointsError: null, banner: clearEditableBanner(state.banner) };
    case 'recipient_id_blurred':
      return state.step === 'form' ? { ...state, recipientIdError: action.error } : state;
    case 'points_blurred':
      return state.step === 'form' ? { ...state, pointsError: action.error } : state;
    case 'form_rejected':
      if (state.step !== 'form') return state;
      return { ...state, recipientIdError: action.recipientIdError, pointsError: action.pointsError, pointsText: action.pointsText };
    case 'check_started':
      if (state.step !== 'form' || state.banner === 'disabled') return state;
      return { ...state, step: 'checking', request: action.request, pointsText: action.pointsText, recipientIdError: null, pointsError: null, banner: null };
    case 'check_cancelled':
      return state.step === 'checking' ? { ...state, step: 'form', request: null } : state;
    case 'check_succeeded':
      if (state.step !== 'checking') return state;
      return { ...state, step: 'confirm', preview: action.preview, idempotencyKey: action.idempotencyKey, confirmProblem: null };
    case 'send_started':
      // Only from confirm: a second tap while sending finds the step already changed and does nothing.
      return canSend(state) ? { ...state, step: 'sending', confirmProblem: null } : state;
    case 'send_succeeded':
      return state.step === 'sending' ? { ...state, step: 'done', sent: action.sent, confirmProblem: null } : state;
    case 'request_failed':
      if (state.step === 'checking') return backToForm(state, action.failure);
      if (state.step === 'sending') return failSending(state, action.failure);
      return state;
    case 'change_pressed':
      if (!canChange(state)) return state;
      return { ...state, step: 'form', request: null, preview: null, idempotencyKey: null, confirmProblem: null };
  }
}
