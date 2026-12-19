import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SignInResult } from '../actions';

/** The "Enter your code" screen's hook: auto-submit on the sixth digit, one confirm at a time, its messages, resend, and no leaks. */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/api/config', () => ({ isApiConfigured: true }));
vi.mock('@/devLog/actionLog', () => ({ logAction: vi.fn() }));
const confirmEmail = vi.fn();
vi.mock('../actions', () => ({ confirmEmail: (...args: unknown[]) => confirmEmail(...args) }));
const resendVerificationCode = vi.fn();
vi.mock('@/api/auth', () => ({ resendVerificationCode: (...args: unknown[]) => resendVerificationCode(...args) }));

const { renderHook, settle, cleanupHooks, deferred } = await import('@/testing/hookHarness');
const { ApiError, OfflineError, RequestCancelledError } = await import('@/api/errors');
const { useEmailVerification } = await import('../hooks/useEmailVerification');

const EMAIL = 'ana@example.com';
const RESULT = { session: { kind: 'signed_in' }, user: { id: 'u' } } as unknown as SignInResult;
const onSignedIn = vi.fn();

const mount = () => renderHook(() => useEmailVerification(EMAIL, onSignedIn));

beforeEach(() => {
  vi.clearAllMocks();
  confirmEmail.mockResolvedValue(RESULT);
  resendVerificationCode.mockResolvedValue(undefined);
});
afterEach(() => cleanupHooks());

describe('typing the code', () => {
  it('keeps digits only, at most six, and does not submit before the sixth', async () => {
    const hook = mount();
    hook.result.setCode('12a3-4');
    expect(hook.result.code).toBe('1234');
    expect(hook.result.canSubmit).toBe(false);
    hook.result.submit();
    await settle();
    expect(confirmEmail).not.toHaveBeenCalled();
    hook.result.setCode('1234567890');
    expect(hook.result.code).toBe('123456');
  });

  it('the sixth digit submits by itself and hands the session on', async () => {
    const hook = mount();
    hook.result.setCode('123456');
    expect(hook.result.isBusy).toBe(true);
    await settle();
    expect(confirmEmail).toHaveBeenCalledExactlyOnceWith(EMAIL, '123456');
    expect(onSignedIn).toHaveBeenCalledExactlyOnceWith(RESULT);
    expect(hook.result).toMatchObject({ isBusy: false, errorMessage: null });
  });

  it('the Confirm button sends the same six digits once, and is off while a confirm is out (AC10)', async () => {
    const pending = deferred<SignInResult>();
    confirmEmail.mockReturnValueOnce(pending.promise);
    const hook = mount();
    hook.result.setCode('123456');
    hook.result.submit();
    hook.result.submit();
    expect(hook.result.canSubmit).toBe(false);
    expect(confirmEmail).toHaveBeenCalledTimes(1);
    pending.resolve(RESULT);
    await settle();
    expect(onSignedIn).toHaveBeenCalledTimes(1);
  });
});

describe('a refused code', () => {
  it('clears the boxes and says the Reviewer words (AC6)', async () => {
    confirmEmail.mockRejectedValueOnce(new ApiError(422, 'invalid_code', 'x'));
    const hook = mount();
    hook.result.setCode('000000');
    await settle();
    expect(hook.result).toMatchObject({ code: '', isBusy: false, errorMessage: 'That code is not right. Check the email and try again.' });
    expect(onSignedIn).not.toHaveBeenCalled();
  });

  it('shows the server words when the code is burnt (429)', async () => {
    confirmEmail.mockRejectedValueOnce(new ApiError(429, 'too_many_requests', 'Too many wrong tries. Ask for a new code.'));
    const hook = mount();
    hook.result.setCode('000000');
    await settle();
    expect(hook.result.errorMessage).toBe('Too many wrong tries. Ask for a new code.');
  });

  it('says an expired code expired', async () => {
    confirmEmail.mockRejectedValueOnce(new ApiError(422, 'code_expired', 'x'));
    const hook = mount();
    hook.result.setCode('000000');
    await settle();
    expect(hook.result.errorMessage).toBe('That code has expired. Ask for a new one.');
  });

  it('offline keeps the typed digits and says it needs a connection (AC20)', async () => {
    confirmEmail.mockRejectedValueOnce(new OfflineError());
    const hook = mount();
    hook.result.setCode('123456');
    await settle();
    expect(hook.result).toMatchObject({ code: '123456', errorMessage: 'Confirming needs a connection. Connect and try again.', isBusy: false });
  });

  it('typing again clears the error, and a retry after a refusal goes through', async () => {
    confirmEmail.mockRejectedValueOnce(new ApiError(422, 'invalid_code', 'x'));
    const hook = mount();
    hook.result.setCode('000000');
    await settle();
    hook.result.setCode('1');
    expect(hook.result.errorMessage).toBeNull();
    hook.result.setCode('123456');
    await settle();
    expect(onSignedIn).toHaveBeenCalledTimes(1);
  });
});

describe('Send a new code', () => {
  it('asks for a code for the address, with a signal, and says "Sent again to" (AC11)', async () => {
    const hook = mount();
    hook.result.resend();
    expect(hook.result.isResending).toBe(true);
    await settle();
    expect(resendVerificationCode).toHaveBeenCalledWith(EMAIL, expect.any(AbortSignal));
    expect(hook.result).toMatchObject({ isResending: false, note: 'Sent again to ana@example.com.', errorMessage: null });
  });

  it('does not start a second resend while one is out', async () => {
    const pending = deferred<undefined>();
    resendVerificationCode.mockReturnValueOnce(pending.promise);
    const hook = mount();
    hook.result.resend();
    hook.result.resend();
    expect(resendVerificationCode).toHaveBeenCalledTimes(1);
    pending.resolve(undefined);
    await settle();
  });

  it('shows the hourly cap in the server words (AC12)', async () => {
    resendVerificationCode.mockRejectedValueOnce(new ApiError(429, 'too_many_requests', 'Too many codes asked for. Try again in an hour.'));
    const hook = mount();
    hook.result.resend();
    await settle();
    expect(hook.result).toMatchObject({ errorMessage: 'Too many codes asked for. Try again in an hour.', note: null });
  });

  it('offline says sending needs a connection (AC20)', async () => {
    resendVerificationCode.mockRejectedValueOnce(new OfflineError());
    const hook = mount();
    hook.result.setCode('12');
    hook.result.resend();
    await settle();
    expect(hook.result).toMatchObject({ code: '12', errorMessage: 'Sending a code needs a connection. Connect and try again.' });
  });
});

describe('leaving the screen', () => {
  it('cancels a resend in flight, and shows nothing for it', async () => {
    let signal: AbortSignal | undefined;
    resendVerificationCode.mockImplementationOnce((_email: string, given: AbortSignal) => {
      signal = given;
      return Promise.reject(new RequestCancelledError());
    });
    const hook = mount();
    hook.result.resend();
    hook.unmount();
    await settle();
    expect(signal?.aborted).toBe(true);
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('a confirm that answers after the screen is gone sets no state (AC10)', async () => {
    const pending = deferred<SignInResult>();
    confirmEmail.mockReturnValueOnce(pending.promise);
    const hook = mount();
    hook.result.setCode('123456');
    hook.unmount();
    pending.reject(new ApiError(422, 'invalid_code', 'x'));
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
