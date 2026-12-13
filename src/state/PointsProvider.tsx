import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { openDatabase, queueWrite } from '@/db/client';
import { getSettings, saveBalanceCache, saveSendableCache } from '@/db/repositories/account';
import { capSendableUnits } from '@/lib/pointUnits';
import { serverNow } from '@/lib/serverClock';

/**
 * The point balance and the part of it that can be sent, in integer units.
 * The server decides both; this holds the last values it reported (cached in
 * SQLite so they show offline) and is updated from /me, a charge, a purchase
 * or the ad status.
 */
type PointsContextValue = {
  /** Null until the cache has been read, or when nothing was ever reported. */
  balanceUnits: number | null;
  /** What can be sent, never more than the balance. Null when unknown. */
  sendableUnits: number | null;
  /** When the server last reported the balance (epoch ms), for "Offline · last checked 3:42 PM". */
  balanceCheckedAt: number | null;
  /**
   * `sendableUnits` is given when the server's answer carried it. Without it
   * the old amount is only capped at the new balance, which is exactly what an
   * exam charge does to it.
   */
  applyServerBalance: (balanceUnits: number, sendableUnits?: number) => void;
  clearBalance: () => void;
};

const PointsContext = createContext<PointsContextValue | null>(null);

type Held = { balanceUnits: number | null; sendableUnits: number | null; checkedAt: number | null };
const NOTHING_HELD: Held = { balanceUnits: null, sendableUnits: null, checkedAt: null };

export function PointsProvider({ children }: { children: React.ReactNode }) {
  const [held, setHeld] = useState<Held>(NOTHING_HELD);

  useEffect(() => {
    let isMounted = true;
    void openDatabase()
      .then(getSettings)
      .then((settings) => {
        if (!isMounted) return;
        // A value already reported by the server beats the cache read.
        setHeld((current) =>
          current.balanceUnits !== null
            ? current
            : {
                balanceUnits: settings.balanceUnitsCache,
                // The cached amount can be older than the cached balance (a charge since); it is never more than it.
                sendableUnits:
                  settings.sendableUnitsCache === null || settings.balanceUnitsCache === null ? settings.sendableUnitsCache : capSendableUnits(settings.sendableUnitsCache, settings.balanceUnitsCache),
                checkedAt: settings.balanceCheckedAt,
              },
        );
      })
      .catch((error: unknown) => console.warn('[reviewer] balance cache unreadable', error));
    return () => {
      isMounted = false;
    };
  }, []);

  const applyServerBalance = useCallback((units: number, sendable?: number) => {
    const checkedAt = serverNow();
    setHeld((current) => {
      const nextSendable = sendable ?? (current.sendableUnits === null ? null : current.sendableUnits);
      return { balanceUnits: units, sendableUnits: nextSendable === null ? null : capSendableUnits(nextSendable, units), checkedAt };
    });
    void queueWrite(async (database) => {
      await saveBalanceCache(database, units, checkedAt);
      if (sendable !== undefined) await saveSendableCache(database, capSendableUnits(sendable, units));
    }).catch((error: unknown) => console.warn('[reviewer] balance cache not saved', error));
  }, []);

  const clearBalance = useCallback(() => setHeld(NOTHING_HELD), []);

  const value = useMemo(
    () => ({ balanceUnits: held.balanceUnits, sendableUnits: held.sendableUnits, balanceCheckedAt: held.checkedAt, applyServerBalance, clearBalance }),
    [held, applyServerBalance, clearBalance],
  );
  return <PointsContext.Provider value={value}>{children}</PointsContext.Provider>;
}

export function usePoints(): PointsContextValue {
  const value = useContext(PointsContext);
  if (!value) throw new Error('usePoints must be used inside PointsProvider.');
  return value;
}
