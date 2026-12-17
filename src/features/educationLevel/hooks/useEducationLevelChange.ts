import { useCallback, useRef, useState } from 'react';
import { hasApiErrorCode, isOfflineError, isRequestCancelled } from '@/api/errors';
import type { EducationLevel } from '@/api/educationLevel';
import { describeAccountError, LEVEL_CHANGED_ELSEWHERE } from '@/features/account/describeAccountError';
import { changeEducationLevel, isDefiniteRefusal } from '@/features/account/levelReset';
import { refreshAccountAfterLevelConflict } from '@/features/account/refreshAfterLevelConflict';
import { createId } from '@/lib/ids';
import { convertPointsToUnits } from '@/lib/pointUnits';
import { useAccount, useSignedInSession } from '@/state/AccountProvider';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { usePoints } from '@/state/PointsProvider';
import { DEFAULT_LEVEL_CHANGE_POINTS, LEVEL_WORDS } from '../levelWords';
import { describeLevelShortfall } from '../levelShortfall';

export type LevelTarget = { level: EducationLevel; otherText: string | null };

const isSameTarget = (a: LevelTarget, b: LevelTarget) => a.level === b.level && (a.otherText ?? '') === (b.otherText ?? '');

/**
 * The level in Settings. Same level with new "other" text is a free save (no question asked). Another level asks once
 * (the modal), or shows the shortfall when the balance cannot cover it. One idempotency key per target is kept while
 * the modal is open, so a retry after a timeout replays the first charge instead of making a second one.
 */
export function useEducationLevelChange() {
  const { account } = useSignedInSession();
  const { serverAccount, applyEducationLevel, applyServerAccount } = useAccount();
  const { balanceUnits, applyServerBalance } = usePoints();
  const isMountedRef = useIsMountedRef();
  const [asked, setAsked] = useState<LevelTarget | null>(null);
  const [isRefusedAsShort, setIsRefusedAsShort] = useState(false);
  const [isChanging, setIsChanging] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const keyRef = useRef<{ target: LevelTarget; key: string } | null>(null);
  const isRunningRef = useRef(false);

  const level = account.educationLevel ?? null;
  const otherText = account.educationLevelOther ?? null;
  const costUnits = convertPointsToUnits(serverAccount?.levelChangePoints ?? DEFAULT_LEVEL_CHANGE_POINTS);

  const shortByUnits = describeLevelShortfall(costUnits, balanceUnits, isRefusedAsShort);

  const send = useCallback(
    async (target: LevelTarget): Promise<boolean> => {
      if (isRunningRef.current) return false;
      isRunningRef.current = true;
      setIsChanging(true);
      setErrorMessage(null);
      if (!keyRef.current || !isSameTarget(keyRef.current.target, target)) keyRef.current = { target, key: createId() };
      try {
        const change = await changeEducationLevel({ ...target, accountId: account.id, expectedLevel: level, idempotencyKey: keyRef.current.key, isPaidChange: target.level !== level });
        applyServerBalance(change.balanceUnits, change.sendableUnits);
        await applyEducationLevel(change.level, change.otherText);
        keyRef.current = null;
        return true;
      } catch (error) {
        if (isRequestCancelled(error)) return false;
        if (hasApiErrorCode(error, 'insufficient_points')) {
          // The modal stays open and turns into the shortfall (the server's word beats a stale balance).
          if (isMountedRef.current) setIsRefusedAsShort(true);
        } else if (hasApiErrorCode(error, 'level_changed_elsewhere')) {
          await refreshAccountAfterLevelConflict(applyServerAccount);
          if (isMountedRef.current) setErrorMessage(LEVEL_CHANGED_ELSEWHERE);
        } else if (isMountedRef.current) {
          // A refusal says nothing was changed. No answer, a server error or an unreadable answer may have charged, so the wording is not "not changed".
          setErrorMessage(isOfflineError(error) ? LEVEL_WORDS.offline : isDefiniteRefusal(error) ? describeAccountError(error, LEVEL_WORDS.failed) : LEVEL_WORDS.unconfirmed);
        }
        return false;
      } finally {
        isRunningRef.current = false;
        if (isMountedRef.current) setIsChanging(false);
      }
    },
    [account.id, applyEducationLevel, applyServerAccount, applyServerBalance, isMountedRef, level],
  );

  /** The picker's Save. Returns nothing: what to show next is in the returned state. */
  const choose = useCallback(
    (target: LevelTarget) => {
      if (level === null) return;
      if (isSameTarget(target, { level, otherText })) return;
      if (target.level === level) void send(target);
      else setAsked(target);
    },
    [level, otherText, send],
  );

  const confirm = useCallback(async () => {
    if (!asked || shortByUnits > 0) return;
    if (await send(asked) && isMountedRef.current) setAsked(null);
  }, [asked, isMountedRef, send, shortByUnits]);

  const dismiss = useCallback(() => {
    setAsked(null);
    setIsRefusedAsShort(false);
    setErrorMessage(null);
  }, []);

  return { level, otherText, costUnits, balanceUnits, asked, shortByUnits, isChanging, errorMessage, choose, confirm, dismiss };
}
