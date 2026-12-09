import { openDatabase } from '@/db/client';
import { summarizeLocalData } from '@/db/repositories/localData';

/** A phone with no topics: a returning account on a fresh or cleared phone, or a new owner after a hand-over. */
export async function isBlankPhone(): Promise<boolean> {
  const summary = await summarizeLocalData(await openDatabase());
  return summary.topicCount === 0;
}
