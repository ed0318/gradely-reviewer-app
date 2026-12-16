import { useState } from 'react';
import { isOfflineError } from '@/api/errors';
import { dropHeldAppleHandoff } from '../appleWeb/appleWebSignIn';
import { describeAccountError, GUARDIAN_AGREEMENT_REQUIRED } from '../describeAccountError';
import { readAgeAnswer, type PendingAgeSignIn } from './ageSignInErrors';
import type { useDeclaredAge } from './useDeclaredAge';

type AgeAnswer = 'too_young' | 'guardian_required';

/**
 * Which sign-in the age dialog is for, and what the server's answers do to the dialog: asking, closing with nothing
 * created, the refusal, the missing tick, and a message while it stays open. The request itself is the caller's.
 * `onAsk` runs when the dialog opens (the screen clears its error line).
 */
export function useAgeDialogFlow(declaredAge: ReturnType<typeof useDeclaredAge>, onAsk: () => void) {
  const [pendingAge, setPendingAge] = useState<PendingAgeSignIn | null>(null);

  /** Opens the dialog for a sign-in that needs it; straight to the refusal when this phone refused an under-11 in the last 24 hours. */
  const askAge = (pending: PendingAgeSignIn) => {
    onAsk();
    setPendingAge(pending);
    declaredAge.open();
  };

  /** A sign-in that worked: the dialog is done. */
  const finishAge = () => {
    declaredAge.close();
    setPendingAge(null);
  };

  /** Ends the dialog with nothing created: the held Apple handoff, if any, goes with it. */
  const closeAge = () => {
    dropHeldAppleHandoff();
    finishAge();
  };

  /** Shows what the server said about the age in the dialog, which stays open. */
  const showAgeAnswer = (answer: AgeAnswer) => {
    if (answer === 'too_young') declaredAge.refuse();
    else declaredAge.demandGuardian(GUARDIAN_AGREEMENT_REQUIRED);
  };

  /** True when the dialog took the failure. Any other failure with the dialog open closes it, and is left for the screen. */
  const handleAgeFailure = (error: unknown): boolean => {
    const answer = readAgeAnswer(error);
    if (answer === 'too_young' || answer === 'guardian_required') {
      showAgeAnswer(answer);
      return true;
    }
    // Offline or a wrong field with the dialog open: it keeps what was picked, and says so.
    if (declaredAge.isOpen && (answer === 'field_invalid' || isOfflineError(error))) {
      declaredAge.showMessage(describeAccountError(error));
      return true;
    }
    if (declaredAge.isOpen) closeAge();
    return false;
  };

  return { pendingAge, askAge, finishAge, closeAge, showAgeAnswer, handleAgeFailure };
}
