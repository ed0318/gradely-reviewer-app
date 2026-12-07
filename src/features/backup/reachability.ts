import { API_URL, isApiConfigured, isApiMocked } from '@/api/config';
import { isMockNetworkOffline } from '@/api/mock/mockNetwork';

const PROBE_TIMEOUT_MS = 5_000;

/** Any answer at all, of any status, means the phone can reach the internet. */
async function answers(url: string, method: 'HEAD' | 'GET'): Promise<boolean> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), PROBE_TIMEOUT_MS);
  try {
    await fetch(url, { method, signal: abort.signal });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Whether the phone is online. There is no network-state module in the app, so
 * this asks: our account service first (when there is a real one), then a tiny
 * Google endpoint, so a quiet service is not mistaken for no connection. Used
 * before an upload so an offline phone says so at once instead of waiting out a
 * request timeout. Google sees only the phone's IP address.
 *
 * While the dummy API's offline switch is on, the answer is no: that is how the
 * offline paths are tried without airplane mode.
 */
export async function isOnline(): Promise<boolean> {
  if (isMockNetworkOffline()) return false;
  if (isApiConfigured && !isApiMocked && (await answers(API_URL, 'HEAD'))) return true;
  return answers('https://www.google.com/generate_204', 'GET');
}
