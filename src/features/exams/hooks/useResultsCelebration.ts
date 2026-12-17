import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { logAction } from '@/devLog/actionLog';
import { isPassingScore } from '../passingScore';
import type { AttemptScoreSummary } from '../scoreAttempt';

/** How long "Checking your answers…" shows. */
export const CHECKING_MS = 3000;

type Verdict = 'passed' | 'not_passed';

/**
 * What Results does when it is opened straight from Submit (`isJustFinished`; opening it from history does
 * nothing extra): the checking moment, then once the results are revealed, confetti if the score passes.
 * The attempt is already saved before any wait, so leaving or killing the app mid-wait loses nothing, and the
 * timer is cleared on unmount.
 *
 * The pass is judged once, at the reveal, against the built-in pass mark. Unmarked essays mean the score is
 * not final, so there is no pass and no confetti, and marking them later fires nothing. A screen reader hears
 * "You passed" on a pass whether or not the confetti is drawn (the confetti itself draws nothing under
 * reduced motion).
 */
export function useResultsCelebration(isJustFinished: boolean, summary: AttemptScoreSummary | null) {
  const [isCheckDone, setIsCheckDone] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);

  const isChecking = isJustFinished && !isCheckDone;

  useEffect(() => {
    if (!isJustFinished || isCheckDone) return;
    const timer = setTimeout(() => setIsCheckDone(true), CHECKING_MS);
    return () => clearTimeout(timer);
  }, [isJustFinished, isCheckDone]);

  // Revealed: judged once, here, while rendering (not in an effect), so the first revealed frame already knows.
  if (isJustFinished && !isChecking && summary !== null && verdict === null) {
    const didPass = summary.pendingCount === 0 && isPassingScore(summary.score, summary.totalPoints);
    setVerdict(didPass ? 'passed' : 'not_passed');
  }

  useEffect(() => {
    if (verdict !== 'passed') return;
    logAction('Results › Confetti');
    AccessibilityInfo.announceForAccessibility('You passed');
  }, [verdict]);

  return { isChecking, isConfettiShown: verdict === 'passed' };
}
