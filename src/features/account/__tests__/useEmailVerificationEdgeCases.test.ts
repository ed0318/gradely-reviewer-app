import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SignInResult } from '../actions';

/**
 * QA gap tests for the "Enter your code" hook (spec reviewer-email-verification, T4): what happens around a confirm
 * that is still out (a resend, a second paste, leaving the screen), and the retry after the code was burnt.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/api/config', () => ({ isApiConfigured: true }));
vi.mock('@/devLog/actionLog', () => ({ logAction: vi.fn() }));
const confirmEmail = vi.fn();
vi.mock('../actions', () => ({ confirmEmail: (...args: unknown[]) => confirmEmail(...args) }));
const resendVerificationCode = vi.fn();
vi.mock('@/api/auth', () => ({ resendVerificationCode: (...args: unknown[]) => resendVerificationCode(...args) }));

const { renderHook, settle, cleanupHooks, deferred } = await import('@/testing/hookHarness');
const { ApiError } = await import('@/api/errors');
const { useEmailVerification } = await import('../hooks/useEmailVerification');

const EMAIL = 'ana@example.com';
const RESULT = { session: { kind: 'signed_in' }, user: { id: 'u' } } as unknown as SignInResult;
const onSignedIn = vi.fn();

const mount = () => renderHook(() => useEmailVerification(EMAIL, onSignedIn));

beforeEach(() => {
  vi.clearAllMocks();
  resendVerificationCode.mockResolvedValue(undefined);
});
afterEach(() => cleanupHooks());

describe('while a confirm is out', () => {
  it('Send a new code does nothing, so a fresh code cannot retire the one being checked', async () => {
    const pending = deferred<SignInResult>();
    confirmEmail.mockReturnValueOnce(pending.promise);
    const hook = mount();
    hook.result.setCode('123456');
    hook.result.resend();
    await settle();
    expect(resendVerificationCode).not.toHaveBeenCalled();
    expect(hook.result.isResending).toBe(false);
    pending.resolve(RESULT);
    await settle();
    expect(onSignedIn).toHaveBeenCalledTimes(1);
  });

  it('a confirm does nothing while Send a new code is out, so the old code is not retired mid-check', async () => {
    const pendingResend = deferred<void>();
    resendVerificationCode.mockReturnValueOnce(pendingResend.promise);
    const hook = mount();
    hook.result.resend();
    await settle();
    expect(hook.result.isResending).toBe(true);
    hook.result.setCode('123456');
    hook.result.submit();
    await settle();
    expect(confirmEmail).not.toHaveBeenCalled();
    expect(hook.result.canSubmit).toBe(false);
    pendingResend.resolve();
    await settle();
    expect(hook.result).toMatchObject({ isResending: false, canSubmit: true });
    hook.result.submit();
    await settle();
    expect(confirmEmail).toHaveBeenCalledExactlyOnceWith(EMAIL, '123456');
  });

  it('a second paste of six digits (iOS autofill firing twice) sends no second confirm (AC10)', async () => {
    const pending = deferred<SignInResult>();
    confirmEmail.mockReturnValueOnce(pending.promise);
    const hook = mount();
    hook.result.setCode('123456');
    hook.result.setCode('123456');
    hook.result.setCode('654321');
    expect(confirmEmail).toHaveBeenCalledExactlyOnceWith(EMAIL, '123456');
    pending.resolve(RESULT);
    await settle();
    expect(onSignedIn).toHaveBeenCalledTimes(1);
  });
});

describe('leaving the screen while a confirm is out (AC10)', () => {
  it('a confirm that works after the screen is gone still hands on the session, since the server spent the code and the token is saved, and sets no state', async () => {
    const pending = deferred<SignInResult>();
    confirmEmail.mockReturnValueOnce(pending.promise);
    const hook = mount();
    hook.result.setCode('123456');
    hook.unmount();
    pending.resolve(RESULT);
    await settle();
    expect(onSignedIn).toHaveBeenCalledExactlyOnceWith(RESULT);
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('after the code was burnt (AC6)', () => {
  it('a new code from Send a new code goes through on the next six digits', async () => {
    confirmEmail.mockRejectedValueOnce(new ApiError(429, 'too_many_requests', 'Too many wrong tries. Ask for a new code.')).mockResolvedValueOnce(RESULT);
    const hook = mount();
    hook.result.setCode('000000');
    await settle();
    expect(hook.result).toMatchObject({ code: '', errorMessage: 'Too many wrong tries. Ask for a new code.' });

    hook.result.resend();
    await settle();
    expect(hook.result).toMatchObject({ errorMessage: null, note: `Sent again to ${EMAIL}.` });

    hook.result.setCode('482913');
    await settle();
    expect(confirmEmail).toHaveBeenLastCalledWith(EMAIL, '482913');
    expect(onSignedIn).toHaveBeenCalledExactlyOnceWith(RESULT);
  });
});
