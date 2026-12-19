import { useEffect, useRef, useState } from 'react';
import { resendVerificationCode } from '@/api/auth';
import { isApiConfigured } from '@/api/config';
import { isOfflineError, isRequestCancelled } from '@/api/errors';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { logAction } from '@/devLog/actionLog';
import { confirmEmail, type SignInResult } from '../actions';
import { describeVerificationError } from '../describeVerificationError';
import { EMAIL_VERIFICATION_COPY } from '../emailVerificationCopy';

export const EMAIL_CODE_LENGTH = 6;
const NOT_CONNECTED_MESSAGE = 'No account server is connected yet.';

/**
 * The "Enter your code" screen: the six digits, the confirm and the resend. The sixth digit submits by itself.
 * A confirm that works hands the session to `onSignedIn` (the same steps as any email log-in follow); one that fails
 * clears the boxes and says why. Leak-free: one confirm at a time, never one while a resend is out (a new code retires
 * the old one, which would cost a try), nothing is set after unmount, and a resend in
 * flight is cancelled when the screen closes. A confirm is never cancelled, because the code is spent the moment the
 * server reads it; its answer is simply not shown once the screen is gone.
 */
export function useEmailVerification(email: string, onSignedIn: (result: SignInResult) => void) {
  const isMountedRef = useIsMountedRef();
  const isConfirmingRef = useRef(false);
  const isResendingRef = useRef(false);
  const resendController = useRef<AbortController | null>(null);
  const [code, setCodeState] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const canSubmit = !isBusy && !isResending && code.length === EMAIL_CODE_LENGTH;

  useEffect(() => () => resendController.current?.abort(), []);

  const submit = async (digits: string) => {
    if (digits.length !== EMAIL_CODE_LENGTH || isConfirmingRef.current || isResendingRef.current) return;
    if (!isApiConfigured) {
      setErrorMessage(NOT_CONNECTED_MESSAGE);
      return;
    }
    isConfirmingRef.current = true;
    setIsBusy(true);
    setErrorMessage(null);
    setNote(null);
    try {
      const result = await confirmEmail(email, digits);
      onSignedIn(result);
    } catch (error) {
      if (!isMountedRef.current) return;
      // Cleared so the next try starts empty rather than making the person delete six wrong digits by hand. The digits
      // stay when there was no answer (offline): nothing was refused.
      if (!isOfflineError(error)) setCodeState('');
      setErrorMessage(describeVerificationError(error, EMAIL_VERIFICATION_COPY.confirmOffline));
    } finally {
      isConfirmingRef.current = false;
      if (isMountedRef.current) setIsBusy(false);
    }
  };

  const resend = async () => {
    if (isResendingRef.current || isConfirmingRef.current) return;
    if (!isApiConfigured) {
      setErrorMessage(NOT_CONNECTED_MESSAGE);
      return;
    }
    resendController.current?.abort();
    const controller = new AbortController();
    resendController.current = controller;
    isResendingRef.current = true;
    setIsResending(true);
    setErrorMessage(null);
    setNote(null);
    logAction('Account › Resend confirmation code');
    try {
      await resendVerificationCode(email, controller.signal);
      if (isMountedRef.current) setNote(EMAIL_VERIFICATION_COPY.sentAgain(email));
    } catch (error) {
      if (isMountedRef.current && !isRequestCancelled(error)) setErrorMessage(describeVerificationError(error, EMAIL_VERIFICATION_COPY.resendOffline));
    } finally {
      isResendingRef.current = false;
      if (isMountedRef.current) setIsResending(false);
    }
  };

  return {
    code,
    setCode: (value: string) => {
      const digits = value.replace(/\D/g, '').slice(0, EMAIL_CODE_LENGTH);
      setErrorMessage(null);
      setCodeState(digits);
      if (digits.length === EMAIL_CODE_LENGTH) void submit(digits);
    },
    isBusy,
    isResending,
    errorMessage,
    note,
    canSubmit,
    submit: () => void submit(code),
    resend: () => void resend(),
  };
}
