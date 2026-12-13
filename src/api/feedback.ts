import type { DeviceDetails, FeedbackKind } from '@/features/feedback/feedbackText';
import { requestResult } from './client';

/** A screenshot makes the body large, so that send waits longer than the usual timeout before giving up on a slow connection. */
const SCREENSHOT_TIMEOUT_MS = 60_000;

export type FeedbackRequest = {
  kind: FeedbackKind;
  message: string;
  /** JPEG or PNG, base64, without a data-URL prefix. */
  screenshot?: string | null;
  device: DeviceDetails;
  signal?: AbortSignal;
};

/**
 * Settings → Send feedback: `POST /feedback`. The server mails the support inbox, Reply-To the student, and adds the
 * account's own details itself. Throws `OfflineError` with no answer, and `ApiError` with `validation_failed` (field
 * messages in `fieldErrors`), `too_many_requests` (ten an hour from one account; `retryAfterSeconds`), or `service_unavailable`
 * when it could not queue the mail.
 */
export async function sendFeedback({ kind, message, screenshot, device, signal }: FeedbackRequest): Promise<{ reference: string }> {
  const result = await requestResult<{ reference: string }>('/feedback', {
    method: 'POST',
    body: { kind, message, screenshot: screenshot ?? null, device },
    signal,
    timeoutMs: screenshot ? SCREENSHOT_TIMEOUT_MS : undefined,
  });
  return { reference: result.reference };
}
