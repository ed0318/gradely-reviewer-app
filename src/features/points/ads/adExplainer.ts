import { openDatabase, queueWrite } from '@/db/client';
import { getSettings, saveAdExplainerAccepted } from '@/db/repositories/account';
import { serverNow } from '@/lib/serverClock';

/** Whether the "earn points by watching ads" explainer was accepted on this phone (kept in SQLite). */
export async function hasAcceptedAdExplainer(): Promise<boolean> {
  const settings = await getSettings(await openDatabase());
  return settings.adExplainerAcceptedAt !== null;
}

/** The explainer was accepted: it is not shown again. */
export function rememberAdExplainer(): Promise<void> {
  return queueWrite((database) => saveAdExplainerAccepted(database, serverNow()));
}
