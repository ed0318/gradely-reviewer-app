import type { PanelNote } from '@/components/EmptyStateWithAction';

/**
 * How a "Try again" on a screen that could not load is going:
 * `idle` = none asked yet, `retrying` = asked and waiting, `failedAgain` = asked and still failing.
 */
export type RetryPhase = 'idle' | 'retrying' | 'failedAgain';

/** The phase once a read has answered. Only a read that follows a Try again counts as "again". */
export function retryPhaseAfterAnswer(phase: RetryPhase, didSucceed: boolean): RetryPhase {
  if (didSucceed || phase === 'idle') return 'idle';
  return 'failedAgain';
}

/** What the panel says after a Try again that did not work; nothing before one or while it runs. */
export function describeStillFailingNote(problem: 'offline' | 'error', phase: RetryPhase): PanelNote | null {
  if (phase !== 'failedAgain') return null;
  return problem === 'offline'
    ? { icon: 'wifi', text: 'Still no connection. Turn on mobile data or Wi-Fi, then try again.' }
    : { icon: 'error', text: 'Still not working. Try again in a moment.' };
}
