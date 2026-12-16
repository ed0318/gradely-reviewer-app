import { useCallback } from 'react';
import { serverNow } from '@/lib/serverClock';
import { activeRefusalStamp, blockUnderAge } from '../underAgeBlock';

/**
 * Whether this phone refused an under-11 sign-up in the last 24 hours, for the age dialog. The time comes from the
 * app's clock (the server's), never the phone's own, so changing the phone's date does not end it. Before any answer
 * from the API in this launch, `serverNow()` is its own best guess (the phone's clock less the skew last kept), and
 * the refusal is measured on that; until the server has answered, an expired or future-dated value changes memory
 * only and the kept value is left alone (see `underAgeBlock.ts`).
 *
 * `checkBlocked` reads the clock at the moment of the call, so a screen left open past 24 hours finds the block gone.
 */
export function useUnderAgeRefusal() {
  const checkBlocked = useCallback((): boolean => activeRefusalStamp(serverNow()) !== null, []);
  const recordRefusal = useCallback(() => void blockUnderAge(serverNow()), []);
  return { checkBlocked, recordRefusal };
}
