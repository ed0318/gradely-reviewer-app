import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchMe, type AccountUser } from '@/api/auth';
import type { EducationLevel } from '@/api/educationLevel';
import { isOfflineError, isRequestCancelled } from '@/api/errors';
import { subscribeToSessionEnd } from '@/api/session';
import type { Profile } from '@/db/records';
import { readAccountSnapshot, saveAccountSnapshot } from '@/features/account/accountSnapshot';
import { clearLevelResetMarkOnSignOut, needsOnboarding, restoreSession, syncAccountFromServer, toAccountSnapshot, type SessionState } from '@/features/account/session';
import { usePoints } from './PointsProvider';

/**
 * Who is signed in and whose phone this is. Holds the state only; the steps
 * that change it live in src/features/account (session.ts, actions, hooks).
 */
export type AccountSessionState = { kind: 'loading' } | SessionState;

type OwnerSession = Extract<SessionState, { kind: 'signed_in' | 'onboarding' }>;

/** Signed in on their own phone, whether or not onboarding is done. */
export function isOwnerSession(session: AccountSessionState): session is OwnerSession {
  return session.kind === 'signed_in' || session.kind === 'onboarding';
}

type AccountContextValue = {
  session: AccountSessionState;
  /** The server's latest copy (sign-in methods, verified email), once /me has answered. */
  serverAccount: AccountUser | null;
  applySession: (session: SessionState, serverAccount?: AccountUser | null) => void;
  applyServerAccount: (user: AccountUser) => Promise<void>;
  applyProfile: (profile: Profile) => void;
  /** The level the server has just set: the session and the phone's copy of the account follow, with no read. */
  applyEducationLevel: (level: EducationLevel, otherText: string | null) => Promise<void>;
};

const AccountContext = createContext<AccountContextValue | null>(null);

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const { applyServerBalance, clearBalance } = usePoints();
  const [session, setSession] = useState<AccountSessionState>({ kind: 'loading' });
  const [serverAccount, setServerAccount] = useState<AccountUser | null>(null);

  const applySession = useCallback(
    (next: SessionState, nextServerAccount: AccountUser | null = null) => {
      setSession(next);
      setServerAccount(nextServerAccount);
      if (nextServerAccount && isOwnerSession(next)) applyServerBalance(nextServerAccount.balanceUnits, nextServerAccount.sendableUnits);
    },
    [applyServerBalance],
  );

  const applyServerAccount = useCallback(
    async (user: AccountUser) => {
      setServerAccount(user);
      applyServerBalance(user.balanceUnits, user.sendableUnits);
      const current = isOwnerSession(session) ? session : null;
      if (!current || current.account.id !== user.id) return;
      const profile = await syncAccountFromServer(user, current.profile);
      // A name and city arriving from the server (onboarding, or set on another phone) finish onboarding;
      // a server that sends no city leaves the phone's copy, which still counts.
      const fromServer = toAccountSnapshot(user);
      const account = { ...fromServer, placeCode: profile.placeCode ?? fromServer.placeCode };
      setSession((latest) =>
        isOwnerSession(latest) && latest.account.id === user.id
          ? { kind: needsOnboarding(fromServer, profile.placeCode) ? 'onboarding' : 'signed_in', account, profile }
          : latest,
      );
    },
    [applyServerBalance, session],
  );

  const applyProfile = useCallback((profile: Profile) => {
    setSession((latest) => (isOwnerSession(latest) ? { ...latest, profile } : latest));
  }, []);

  const applyEducationLevel = useCallback(async (level: EducationLevel, otherText: string | null) => {
    const stored = await readAccountSnapshot();
    if (stored) await saveAccountSnapshot({ ...stored, educationLevel: level, educationLevelOther: otherText });
    setServerAccount((latest) => (latest ? { ...latest, educationLevel: level, educationLevelOther: otherText } : latest));
    setSession((latest) => (isOwnerSession(latest) ? { ...latest, account: { ...latest.account, educationLevel: level, educationLevelOther: otherText } } : latest));
  }, []);

  // Launch: read the stored session without waiting on the network.
  useEffect(() => {
    let isMounted = true;
    void restoreSession()
      .catch((error: unknown) => {
        console.warn('[reviewer] session not restored', error);
        return { state: { kind: 'signed_out' }, user: null } as const;
      })
      .then((restored) => {
        // The /me a token-with-no-snapshot launch had to ask is applied here, so the effect below does not ask again.
        if (isMounted) applySession(restored.state, restored.user);
      });
    return () => {
      isMounted = false;
    };
    // applySession only changes with applyServerBalance, which is stable: launch restores once.
  }, [applySession]);

  // Once signed in, refresh the account from the server in the background.
  const signedInAccountId = isOwnerSession(session) ? session.account.id : null;
  const isServerAccountLoaded = serverAccount?.id === signedInAccountId;
  useEffect(() => {
    if (!signedInAccountId || isServerAccountLoaded) return;
    const controller = new AbortController();
    fetchMe(controller.signal)
      .then((user) => applyServerAccount(user))
      .catch((error: unknown) => {
        if (!isRequestCancelled(error) && !isOfflineError(error)) console.warn('[reviewer] account refresh failed', error);
      });
    return () => controller.abort();
    // applyServerAccount changes with session; refreshing once per account is the intent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedInAccountId, isServerAccountLoaded]);

  // The server refused the token, or the person signed out: back to sign-in.
  useEffect(
    () =>
      subscribeToSessionEnd((reason) => {
        if (reason !== 'refused') void clearLevelResetMarkOnSignOut();
        void saveAccountSnapshot(null);
        setServerAccount(null);
        clearBalance();
        setSession({ kind: 'signed_out' });
      }),
    [clearBalance],
  );

  const value = useMemo(
    () => ({ session, serverAccount, applySession, applyServerAccount, applyProfile, applyEducationLevel }),
    [session, serverAccount, applySession, applyServerAccount, applyProfile, applyEducationLevel],
  );
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountContextValue {
  const value = useContext(AccountContext);
  if (!value) throw new Error('useAccount must be used inside AccountProvider.');
  return value;
}

/** The owner's session (signed in, or onboarding), for screens that only render then. */
export function useSignedInSession(): OwnerSession {
  const { session } = useAccount();
  if (!isOwnerSession(session)) throw new Error('This screen needs a signed-in session.');
  return session;
}
