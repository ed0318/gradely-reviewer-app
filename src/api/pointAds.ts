import { requestResult } from './client';

/** Why the server says an ad cannot be watched right now. Null when one can. */
export type AdStatusReason = 'ads_disabled' | 'window_cap' | (string & {});

/** Earn points: what the server allows. Points are integer units (1 point = 4 units). */
export type AdStatus = {
  /** False when ads are switched off (for this platform, or altogether). */
  enabled: boolean;
  reason: AdStatusReason | null;
  unitsPerAd: number;
  adsPerWindow: number;
  windowHours: number;
  adsLeft: number;
  /** When the next ad round starts (ISO, UTC); shown in the phone's time zone. */
  nextResetAt: string;
  canWatch: boolean;
  balanceUnits: number;
  sendableUnits: number;
};

type AdStatusPayload = {
  enabled: boolean;
  reason: AdStatusReason | null;
  units_per_ad: number;
  ads_per_window: number;
  window_hours: number;
  ads_left: number;
  next_reset_at: string;
  can_watch: boolean;
  balance_units: number;
  sendable_units: number;
};

/** The ad status and the balance, read together. */
export async function fetchAdStatus(signal?: AbortSignal): Promise<AdStatus> {
  const payload = await requestResult<AdStatusPayload>('/points/ads/status', { signal });
  return {
    enabled: payload.enabled,
    reason: payload.reason ?? null,
    unitsPerAd: payload.units_per_ad,
    adsPerWindow: payload.ads_per_window,
    windowHours: payload.window_hours,
    adsLeft: payload.ads_left,
    nextResetAt: payload.next_reset_at,
    canWatch: payload.can_watch,
    balanceUnits: payload.balance_units,
    sendableUnits: payload.sendable_units,
  };
}

/** A one-time token for one ad. The ad network hands it back to the server when the ad is watched. */
export type AdToken = { token: string; expiresAt: string; adsLeft: number; nextResetAt: string };

type AdTokenPayload = { token: string; expires_at: string; ads_left: number; next_reset_at: string };

/**
 * Asks for a token before an ad is requested. Throws `ApiError` `ads_disabled`
 * (403), `window_cap` (429; read the status again for the reset time) or
 * `too_many_requests` (429), and `OfflineError` with no answer.
 */
export async function issueAdToken(signal?: AbortSignal): Promise<AdToken> {
  const payload = await requestResult<AdTokenPayload>('/points/ads/tokens', { method: 'POST', signal });
  return { token: payload.token, expiresAt: payload.expires_at, adsLeft: payload.ads_left, nextResetAt: payload.next_reset_at };
}
