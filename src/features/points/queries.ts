import { fetchMe } from '@/api/auth';
import type { BalanceRead } from './pointsQueryKeys';
import { serverNow } from '@/lib/serverClock';

/** `GET /me`, then the balance and the sendable amount go where the whole app reads them. The kept copy is `PointsProvider`. */
export async function readServerBalance(signal: AbortSignal, applyServerBalance: (balanceUnits: number, sendableUnits?: number) => void): Promise<BalanceRead> {
  const user = await fetchMe(signal);
  applyServerBalance(user.balanceUnits, user.sendableUnits);
  return { checkedAt: serverNow() };
}
