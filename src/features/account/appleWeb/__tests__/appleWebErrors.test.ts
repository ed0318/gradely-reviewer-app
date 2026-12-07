import { describe, expect, it, vi } from 'vitest';

class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly needsVerification = false,
    readonly email?: string,
    readonly code?: string,
  ) {
    super(message);
  }
}
class OfflineError extends Error {}
vi.mock('@/api/errors', () => ({ ApiError, OfflineError }));

const { APPLE_WEB_MESSAGES, appleWebMessageFor, appleWebMessageForError } = await import('../appleWebErrors');

describe('appleWebMessageFor', () => {
  it('maps each failure to its sentence', () => {
    expect(appleWebMessageFor({ offline: true })).toBe(APPLE_WEB_MESSAGES.offline);
    expect(appleWebMessageFor({ status: 422, code: 'apple_sign_in_expired' })).toBe(APPLE_WEB_MESSAGES.expired);
    expect(appleWebMessageFor({ status: 503, code: 'apple_web_unavailable' })).toBe(APPLE_WEB_MESSAGES.unavailable);
    expect(appleWebMessageFor({ status: 403 })).toBe(APPLE_WEB_MESSAGES.inactive);
    expect(appleWebMessageFor({ status: 429 })).toBe(APPLE_WEB_MESSAGES.throttle);
    expect(appleWebMessageFor({ status: 500 })).toBe(APPLE_WEB_MESSAGES.server);
    expect(appleWebMessageFor({ status: 503 })).toBe(APPLE_WEB_MESSAGES.server);
    expect(appleWebMessageFor({ status: 422 })).toBe(APPLE_WEB_MESSAGES.failed);
  });

  it('uses the final wording, with no contractions and no codes', () => {
    expect(APPLE_WEB_MESSAGES.offline).toBe('Could not reach Gradely. Check your internet and try again.');
    expect(APPLE_WEB_MESSAGES.expired).toBe('That Apple sign-in took too long. Try again.');
    expect(APPLE_WEB_MESSAGES.unavailable).toBe('Apple sign-in is not available right now. Use another way to sign in.');
    for (const text of Object.values(APPLE_WEB_MESSAGES)) expect(text).not.toMatch(/n't|apple_|_/);
  });
});

describe('appleWebMessageForError', () => {
  it('words what the API client throws', () => {
    expect(appleWebMessageForError(new OfflineError())).toBe(APPLE_WEB_MESSAGES.offline);
    expect(appleWebMessageForError(new ApiError(422, 'server text', false, undefined, 'apple_sign_in_expired'))).toBe(APPLE_WEB_MESSAGES.expired);
    expect(appleWebMessageForError(new ApiError(403, 'server text'))).toBe(APPLE_WEB_MESSAGES.inactive);
  });

  it('never shows the server’s own text, or anything unexpected', () => {
    expect(appleWebMessageForError(new ApiError(418, 'raw server text'))).toBe(APPLE_WEB_MESSAGES.failed);
    expect(appleWebMessageForError(new TypeError('boom'))).toBe(APPLE_WEB_MESSAGES.failed);
  });
});
