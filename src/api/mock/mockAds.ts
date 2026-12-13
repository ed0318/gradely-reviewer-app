import { encodeBase64 } from '@/lib/base64';
import { appendLedgerRow } from './mockLedger';
import type { MockContext } from './mockServer';
import { MOCK_AD_SETTINGS, MOCK_AD_TOKEN_LIFETIME_MS, type MockAdSettings, type MockAdToken, type MockTransaction, type MockUser } from './mockState';

/**
 * The dummy server's rewarded-ad rules, the ones reviewer-api has: a rolling
 * cap (an ad counts for `windowHours` after it was credited, and frees its slot
 * exactly then), a rolling bonus (`adsRequired` ads in any `bonus.windowHours`,
 * each ad counted toward one bonus only), one-time tokens, and the credit that
 * arrives from the ad network's callback (`creditMockAdReward`), never from the
 * app. Every time is the server's clock.
 */

/** Manila has no daylight saving: always UTC+8. */
const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export type AdWindow = { start: Date; nextResetAt: Date };

/**
 * The fixed window `now` falls in. Windows are `windowHours` long and start at
 * 00:00 Manila. Not used for ads any more (their cap is rolling); the transfer
 * limits use it for the Manila day.
 */
export function computeAdWindow(now: Date, windowHours: number): AdWindow {
  const length = windowHours * HOUR_MS;
  const manilaMs = now.getTime() + MANILA_OFFSET_MS;
  const startMs = Math.floor(manilaMs / length) * length - MANILA_OFFSET_MS;
  return { start: new Date(startMs), nextResetAt: new Date(startMs + length) };
}

const settingsOf = (context: MockContext): MockAdSettings => context.adSettings ?? MOCK_AD_SETTINGS;

/** The user's credited ads that still count, oldest first: those from the last `hours` hours, up to now. */
function listCreditedAdsWithin(context: MockContext, user: MockUser, hours: number): MockTransaction[] {
  const now = context.now().getTime();
  const since = now - hours * HOUR_MS;
  return context.state.transactions
    .filter((row) => {
      if (row.userId !== user.id || row.type !== 'ad_reward') return false;
      const at = new Date(row.createdAt).getTime();
      return at > since && at <= now;
    })
    .sort((a, b) => a.id - b.id);
}

/** The ad whose watching paid the user's latest bonus. Ads up to it are spent; none yet: 0. Kept in the bonus row's key. */
function findBonusAnchorId(context: MockContext, user: MockUser): number {
  const rows = context.state.transactions.filter((row) => row.userId === user.id && row.type === 'ad_bonus');
  const latest = rows.reduce<MockTransaction | null>((best, row) => (best === null || row.id > best.id ? row : best), null);
  return Number(latest?.idempotencyKey?.replace('ad-bonus:', '') ?? 0) || 0;
}

/** Ads in the bonus window that no earlier bonus used. */
function countBonusAds(context: MockContext, user: MockUser, settings: MockAdSettings): number {
  const anchorId = findBonusAnchorId(context, user);
  return listCreditedAdsWithin(context, user, settings.bonus.windowHours).filter((row) => row.id > anchorId).length;
}

type AdAnswer = { status: number; body: unknown };
const ok = (result: unknown, message: string, status = 200): AdAnswer => ({ status, body: { success: true, message, result } });
const refuse = (status: number, code: string, message: string): AdAnswer => ({ status, body: { success: false, code, message } });
const invalidPlatform = (): AdAnswer => ({
  status: 422,
  body: { success: false, code: 'validation_failed', message: 'The platform field must be android or ios.', errors: { platform: ['The platform field must be android or ios.'] } },
});

const isPlatform = (value: unknown): boolean => value === 'android' || value === 'ios';

/** The cap as the ledger stands: how many ads are left, and when the oldest counted one frees its slot. */
function readCap(context: MockContext, user: MockUser, settings: MockAdSettings) {
  const counted = listCreditedAdsWithin(context, user, settings.windowHours);
  const adsLeft = Math.max(0, settings.adsPerWindow - counted.length);
  const oldest = counted[0];
  const nextSlotAt = oldest ? new Date(new Date(oldest.createdAt).getTime() + settings.windowHours * HOUR_MS).toISOString() : null;
  return { adsLeft, nextSlotAt };
}

/** `GET /points/ads/status?platform=`. */
export function readMockAdStatus(context: MockContext, user: MockUser, platform: unknown = 'android'): AdAnswer {
  if (!isPlatform(platform)) return invalidPlatform();
  const settings = settingsOf(context);
  const { adsLeft, nextSlotAt } = readCap(context, user, settings);
  const reason = !settings.enabled ? 'ads_disabled' : adsLeft === 0 ? 'window_cap' : null;
  return ok(
    {
      enabled: settings.enabled,
      reason,
      units_per_ad: settings.unitsPerAd,
      ads_per_window: settings.adsPerWindow,
      window_hours: settings.windowHours,
      ads_left: adsLeft,
      next_slot_at: nextSlotAt,
      can_watch: reason === null,
      balance_units: user.balanceUnits,
      sendable_units: user.sendableUnits,
      bonus: settings.bonus.enabled
        ? {
            ads_required: settings.bonus.adsRequired,
            bonus_units: settings.bonus.bonusUnits,
            period_hours: settings.bonus.windowHours,
            ads_counted: Math.min(countBonusAds(context, user, settings), settings.bonus.adsRequired),
          }
        : null,
    },
    'Ad status.',
  );
}

/** 43 characters of base64url: 32 random bytes, as the real server's token is. */
function makeTokenText(): string {
  const bytes = Uint8Array.from({ length: 32 }, () => Math.floor(Math.random() * 256));
  return encodeBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** `POST /points/ads/tokens`. Refuses when ads are off or the rolling window is full. */
export function issueMockAdToken(context: MockContext, user: MockUser, body: Record<string, unknown> | null = { platform: 'android' }): AdAnswer {
  if (!isPlatform(body?.platform)) return invalidPlatform();
  const settings = settingsOf(context);
  if (!settings.enabled) return refuse(403, 'ads_disabled', 'Ads are not available right now.');
  const { adsLeft, nextSlotAt } = readCap(context, user, settings);
  if (adsLeft <= 0) return refuse(429, 'window_cap', 'You have watched all the ads for now.');

  const issuedAt = context.now();
  const token: MockAdToken = {
    token: makeTokenText(),
    userId: user.id,
    issuedAt: issuedAt.toISOString(),
    expiresAt: new Date(issuedAt.getTime() + MOCK_AD_TOKEN_LIFETIME_MS).toISOString(),
    consumedAt: null,
  };
  context.state.adTokens.push(token);
  return ok({ token: token.token, expires_at: token.expiresAt, ads_left: adsLeft, next_slot_at: nextSlotAt }, 'Ad token issued.', 201);
}

/**
 * What the ad network's server callback does when an ad is watched to the end:
 * the token must exist, be unexpired and unused, and the rolling window must
 * not be full (the cap is checked again here, as on the real server). Then one
 * `ad_reward` row is written, the bonus is paid if the ad reaches it, and the
 * token is spent. Returns the `ad_reward` row, or null when the callback is
 * refused (the callback still answers 200).
 */
export function creditMockAdReward(context: MockContext, tokenText: string): MockTransaction | null {
  const token = context.state.adTokens.find((candidate) => candidate.token === tokenText);
  if (!token || token.consumedAt !== null) return null;
  const now = context.now();
  if (new Date(token.expiresAt).getTime() <= now.getTime()) return null;
  const user = context.state.users.find((candidate) => candidate.id === token.userId);
  if (!user) return null;

  const settings = settingsOf(context);
  token.consumedAt = now.toISOString();
  if (readCap(context, user, settings).adsLeft <= 0) return null;

  const reward = appendLedgerRow(context, user, { type: 'ad_reward', units: settings.unitsPerAd });
  if (settings.bonus.enabled && countBonusAds(context, user, settings) >= settings.bonus.adsRequired) {
    // The key names the ad that reached the target: later counts start after it.
    appendLedgerRow(context, user, { type: 'ad_bonus', units: settings.bonus.bonusUnits, idempotencyKey: `ad-bonus:${reward.id}` });
  }
  return reward;
}
