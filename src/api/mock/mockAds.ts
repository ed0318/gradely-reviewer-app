import { encodeBase64 } from '@/lib/base64';
import { appendLedgerRow } from './mockLedger';
import type { MockContext } from './mockServer';
import { MOCK_AD_SETTINGS, MOCK_AD_TOKEN_LIFETIME_MS, type MockAdSettings, type MockAdToken, type MockTransaction, type MockUser } from './mockState';

/**
 * The dummy server's rewarded-ad rules, the ones reviewer-api will have: ad
 * windows in Asia/Manila, a cap per window, one-time tokens, and the credit
 * that arrives from the ad network's callback (`creditMockAdReward`), never
 * from the app.
 */

/** Manila has no daylight saving: always UTC+8. */
const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export type AdWindow = { start: Date; nextResetAt: Date };

/**
 * The ad window `now` falls in. Windows are `windowHours` long and start at
 * 00:00 Manila, so 12-hour windows start at 00:00 and 12:00 Manila.
 */
export function computeAdWindow(now: Date, windowHours: number): AdWindow {
  const length = windowHours * HOUR_MS;
  const manilaMs = now.getTime() + MANILA_OFFSET_MS;
  const startMs = Math.floor(manilaMs / length) * length - MANILA_OFFSET_MS;
  return { start: new Date(startMs), nextResetAt: new Date(startMs + length) };
}

const settingsOf = (context: MockContext): MockAdSettings => context.adSettings ?? MOCK_AD_SETTINGS;

function countAdsInWindow(context: MockContext, user: MockUser, window: AdWindow): number {
  const start = window.start.getTime();
  const end = window.nextResetAt.getTime();
  return context.state.transactions.filter((row) => {
    if (row.userId !== user.id || row.type !== 'ad_reward') return false;
    const at = new Date(row.createdAt).getTime();
    return at >= start && at < end;
  }).length;
}

type AdAnswer = { status: number; body: unknown };
const ok = (result: unknown, message: string, status = 200): AdAnswer => ({ status, body: { success: true, message, result } });
const refuse = (status: number, code: string, message: string): AdAnswer => ({ status, body: { success: false, code, message } });

/** `GET /points/ads/status`. */
export function readMockAdStatus(context: MockContext, user: MockUser): AdAnswer {
  const settings = settingsOf(context);
  const window = computeAdWindow(context.now(), settings.windowHours);
  const adsLeft = Math.max(0, settings.adsPerWindow - countAdsInWindow(context, user, window));
  const reason = !settings.enabled ? 'ads_disabled' : adsLeft === 0 ? 'window_cap' : null;
  return ok(
    {
      enabled: settings.enabled,
      reason,
      units_per_ad: settings.unitsPerAd,
      ads_per_window: settings.adsPerWindow,
      window_hours: settings.windowHours,
      ads_left: adsLeft,
      next_reset_at: window.nextResetAt.toISOString(),
      can_watch: reason === null,
      balance_units: user.balanceUnits,
      sendable_units: user.sendableUnits,
    },
    'Ad status.',
  );
}

/** 43 characters of base64url: 32 random bytes, as the real server's token is. */
function makeTokenText(): string {
  const bytes = Uint8Array.from({ length: 32 }, () => Math.floor(Math.random() * 256));
  return encodeBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** `POST /points/ads/tokens`. Refuses when ads are off or the window is full. */
export function issueMockAdToken(context: MockContext, user: MockUser): AdAnswer {
  const settings = settingsOf(context);
  if (!settings.enabled) return refuse(403, 'ads_disabled', 'Ads are not available right now.');
  const window = computeAdWindow(context.now(), settings.windowHours);
  const adsLeft = settings.adsPerWindow - countAdsInWindow(context, user, window);
  if (adsLeft <= 0) return refuse(429, 'window_cap', 'You have watched all the ads for this round.');

  const issuedAt = context.now();
  const token: MockAdToken = {
    token: makeTokenText(),
    userId: user.id,
    issuedAt: issuedAt.toISOString(),
    expiresAt: new Date(issuedAt.getTime() + MOCK_AD_TOKEN_LIFETIME_MS).toISOString(),
    consumedAt: null,
  };
  context.state.adTokens.push(token);
  return ok({ token: token.token, expires_at: token.expiresAt, ads_left: adsLeft, next_reset_at: window.nextResetAt.toISOString() }, 'Ad token issued.', 201);
}

/**
 * What the ad network's server callback does when an ad is watched to the end:
 * the token must exist, be unexpired and unused, and the window must not be
 * full. Then one `ad_reward` row is written and the token is spent. Returns the
 * row, or null when the callback is refused (the callback still answers 200).
 */
export function creditMockAdReward(context: MockContext, tokenText: string): MockTransaction | null {
  const token = context.state.adTokens.find((candidate) => candidate.token === tokenText);
  if (!token || token.consumedAt !== null) return null;
  const now = context.now();
  if (new Date(token.expiresAt).getTime() <= now.getTime()) return null;
  const user = context.state.users.find((candidate) => candidate.id === token.userId);
  if (!user) return null;

  const settings = settingsOf(context);
  const window = computeAdWindow(now, settings.windowHours);
  if (countAdsInWindow(context, user, window) >= settings.adsPerWindow) return null;

  token.consumedAt = now.toISOString();
  return appendLedgerRow(context, user, { type: 'ad_reward', units: settings.unitsPerAd });
}
