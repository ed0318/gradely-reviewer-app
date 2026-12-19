import { describe, expect, it } from 'vitest';
import { ApiError, OfflineError, RequestCancelledError } from '@/api/errors';
import { describeAccountError } from '../describeAccountError';
import { describeVerificationError } from '../describeVerificationError';

const OFFLINE = 'Confirming needs a connection. Connect and try again.';

describe('the code screen shows the server words for too_many_requests', () => {
  it('five wrong tries', () => {
    const error = new ApiError(429, 'too_many_requests', 'Too many wrong tries. Ask for a new code.');
    expect(describeVerificationError(error, OFFLINE)).toBe('Too many wrong tries. Ask for a new code.');
  });

  it('the sixth code in an hour', () => {
    const error = new ApiError(429, 'too_many_requests', 'Too many codes asked for. Try again in an hour.');
    expect(describeVerificationError(error, OFFLINE)).toBe('Too many codes asked for. Try again in an hour.');
  });

  it('a 429 with no words (a limiter in front of the app) says the wrong-tries line', () => {
    expect(describeVerificationError(new ApiError(429, 'too_many_requests', ''), OFFLINE)).toBe('Too many wrong tries. Ask for a new code.');
  });

  it('everywhere else a 429 keeps the account words', () => {
    expect(describeAccountError(new ApiError(429, 'too_many_requests', 'Too many codes asked for. Try again in an hour.'))).toBe('Too many tries. Please wait a minute and try again.');
  });
});

describe('the other answers on the code screen', () => {
  it('wrong and expired codes keep the Reviewer words', () => {
    expect(describeVerificationError(new ApiError(422, 'invalid_code', 'x'), OFFLINE)).toBe('That code is not right. Check the email and try again.');
    expect(describeVerificationError(new ApiError(422, 'code_expired', 'x'), OFFLINE)).toBe('That code has expired. Ask for a new one.');
  });

  it('offline says the screen own line; a cancelled request says nothing', () => {
    expect(describeVerificationError(new OfflineError(), OFFLINE)).toBe(OFFLINE);
    expect(describeVerificationError(new RequestCancelledError(), OFFLINE)).toBeNull();
  });
});

describe('describeAccountError for the sign-up code', () => {
  it('email_unverified', () => {
    expect(describeAccountError(new ApiError(403, 'email_unverified', 'x'))).toBe('Confirm your email to continue. Check your inbox for your code.');
  });

  it('email_taken says Log in instead, whatever the server wording', () => {
    expect(describeAccountError(new ApiError(409, 'email_taken', 'An account already uses that email. Sign in instead.'))).toBe('An account already uses that email. Log in instead.');
  });

  it('email_taken on an address waiting for its code shows the server advice as sent', () => {
    const message = 'This email is waiting to be confirmed. Log in with the password you chose first, or tap Forgot your password?';
    expect(describeAccountError(new ApiError(409, 'email_taken', message))).toBe(message);
  });
});
