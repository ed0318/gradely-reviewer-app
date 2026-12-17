import { useCallback, useRef, useState } from 'react';
import { logAction } from '@/devLog/actionLog';

export type SpendKind = 'create' | 'schedule' | 'retake';

/** What the confirm modal asks about: which action, and how many items it would charge for. */
export type SpendRequest = { kind: SpendKind; itemCount: number };

type Asked = SpendRequest & { start: () => void };

/**
 * "Ask before using points": the step in front of the charge flow's `begin`. `ask` holds `start` and shows the
 * modal until the person answers. (Free exams never call `ask`: they have nothing to confirm.)
 * Only `confirm` runs it, and only once however fast it is tapped; `cancel` drops it and spends nothing.
 * The charge flow, its idempotency key and its busy state are untouched.
 */
export function useSpendConfirmation() {
  const [request, setRequest] = useState<SpendRequest | null>(null);
  const askedRef = useRef<Asked | null>(null);

  const ask = useCallback((kind: SpendKind, itemCount: number, start: () => void) => {
    askedRef.current = { kind, itemCount, start };
    setRequest({ kind, itemCount });
  }, []);

  const confirm = useCallback(() => {
    const asked = askedRef.current;
    // A second tap finds nothing held.
    if (!asked) return;
    askedRef.current = null;
    setRequest(null);
    logAction('Exam › Confirm charge', { itemCount: asked.itemCount });
    asked.start();
  }, []);

  const cancel = useCallback(() => {
    askedRef.current = null;
    setRequest(null);
  }, []);

  return { request, ask, confirm, cancel };
}
