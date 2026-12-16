import { useCallback, useEffect, useRef, useState } from 'react';
import type { DeclaredAge } from '@/api/auth';
import { describeAccountError } from '../describeAccountError';
import { hasAppleReturn, takeAppleReturn } from './appleReturnStash';
import { confirmAppleWebAge, finishAppleWebReturn, signInWithAppleOnWeb, type AppleWebResult } from './appleWebSignIn';

type Options = {
  /** Lets the sign-in screen lock its own buttons while Apple's sign-in runs. */
  setBusy: (busy: boolean) => void;
  /** Called with how a sign-in ended, unless the screen is already gone. */
  onResult: (result: AppleWebResult) => void;
};

/**
 * Android's Apple sign-in for the sign-in screen.
 *
 * Owns what the screen should not: one run at a time, cancelling the requests when the screen goes away, and never
 * setting state after that. A sign-in that the server has already issued still starts its session; only the screen's
 * reaction is dropped.
 *
 * On mount it also finishes a sign-in whose browser trip outlived the app process, from the link back that the
 * new process was opened with.
 */
export function useAppleWebSignIn({ setBusy, onResult }: Options) {
  // True from the first render when the app was opened by the link back, so the screen never shows the buttons as
  // free while the sign-in finishes.
  const [finishing, setFinishing] = useState(hasAppleReturn);
  const controller = useRef<AbortController | null>(null);
  const running = useRef(false);
  const latest = useRef({ setBusy, onResult });

  useEffect(() => {
    latest.current = { setBusy, onResult };
  });

  const run = useCallback(async (work: (signal: AbortSignal) => Promise<AppleWebResult | null>) => {
    if (running.current) return;
    running.current = true;
    const mine = new AbortController();
    controller.current = mine;

    latest.current.setBusy(true);
    try {
      const result = await work(mine.signal);
      if (result && !mine.signal.aborted) latest.current.onResult(result);
    } catch (error) {
      const message = describeAccountError(error);
      if (message && !mine.signal.aborted) latest.current.onResult({ kind: 'failed', message });
    } finally {
      running.current = false;
      if (!mine.signal.aborted) {
        latest.current.setBusy(false);
        setFinishing(false);
      }
    }
  }, []);

  const signIn = useCallback(() => run((signal) => signInWithAppleOnWeb(signal)), [run]);

  /** "Continue" on the age dialog: the held handoff is sent again with the age (Apple's page only if that fails). */
  const confirmAge = useCallback((declaredAge: DeclaredAge) => run((signal) => confirmAppleWebAge(signal, declaredAge)), [run]);

  useEffect(() => {
    const url = takeAppleReturn();
    if (url) void run((signal) => finishAppleWebReturn(url, signal));
    return () => controller.current?.abort();
  }, [run]);

  return { signIn, confirmAge, finishing };
}
